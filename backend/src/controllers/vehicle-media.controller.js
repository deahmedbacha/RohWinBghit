/**
 * Vehicle Photos & Documents Controller
 * Handles multi-photo uploads and document certification workflow
 */
const ResponseUtil = require('../utils/response.util');
const path = require('path');
const fs = require('fs');

class VehicleMediaController {
    constructor({ db, upload }) {
        this.db = db;
        this.upload = upload;
    }

    /* ════════════════════════════════════════════════════════════
     *  PHOTOS
     * ════════════════════════════════════════════════════════════ */

    /** POST /vehicles/:id/photos — upload multiple photos */
    uploadPhotos = async (req, res) => {
        try {
            const vehicleId = req.params.id;

            // Verify ownership
            const vehicle = await this.db('vehicles')
                .where({ id: vehicleId, owner_id: req.user.userId, is_active: true })
                .first();
            if (!vehicle) return ResponseUtil.notFound(res, 'Véhicule non trouvé');

            if (!req.files || req.files.length === 0) {
                return ResponseUtil.badRequest(res, 'Aucune photo envoyée');
            }

            // Determine current max order
            const maxOrder = await this.db('vehicle_photos')
                .where({ vehicle_id: vehicleId })
                .max('display_order as max')
                .first();
            let order = (maxOrder?.max || 0) + 1;

            const labels = req.body.labels
                ? (Array.isArray(req.body.labels) ? req.body.labels : [req.body.labels])
                : [];

            const photos = [];
            for (let i = 0; i < req.files.length; i++) {
                const file = req.files[i];
                const url = `/uploads/vehicles/${file.filename}`;
                const label = labels[i] || 'other';

                const [photo] = await this.db('vehicle_photos')
                    .insert({
                        vehicle_id: vehicleId,
                        url,
                        label,
                        display_order: order++,
                    })
                    .returning('*');
                photos.push(photo);
            }

            ResponseUtil.created(res, photos, `${photos.length} photo(s) ajoutée(s)`);
        } catch (error) {
            console.error('[UploadPhotos Error]', error);
            ResponseUtil.error(res, 'Échec de l\'upload: ' + error.message);
        }
    };

    /** GET /vehicles/:id/photos */
    getPhotos = async (req, res) => {
        try {
            const photos = await this.db('vehicle_photos')
                .where({ vehicle_id: req.params.id })
                .orderBy('display_order', 'asc');
            ResponseUtil.success(res, photos, 'Photos récupérées');
        } catch (error) {
            ResponseUtil.error(res, 'Échec de la récupération des photos');
        }
    };

    /** DELETE /vehicles/:id/photos/:photoId */
    deletePhoto = async (req, res) => {
        try {
            const { id: vehicleId, photoId } = req.params;

            // Verify ownership
            const vehicle = await this.db('vehicles')
                .where({ id: vehicleId, owner_id: req.user.userId })
                .first();
            if (!vehicle) return ResponseUtil.notFound(res, 'Véhicule non trouvé');

            const photo = await this.db('vehicle_photos')
                .where({ id: photoId, vehicle_id: vehicleId })
                .first();
            if (!photo) return ResponseUtil.notFound(res, 'Photo non trouvée');

            // Try to delete file from disk
            try {
                const filePath = path.join(__dirname, '../../', photo.url);
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            } catch { /* ignore fs errors */ }

            await this.db('vehicle_photos').where({ id: photoId }).del();
            ResponseUtil.success(res, null, 'Photo supprimée');
        } catch (error) {
            ResponseUtil.error(res, 'Échec de la suppression');
        }
    };

    /* ════════════════════════════════════════════════════════════
     *  DOCUMENTS
     * ════════════════════════════════════════════════════════════ */

    /** POST /vehicles/:id/documents — upload a certification document */
    uploadDocument = async (req, res) => {
        try {
            const vehicleId = req.params.id;
            const { documentType } = req.body;

            if (!['carte_grise', 'assurance', 'controle_technique'].includes(documentType)) {
                return ResponseUtil.badRequest(res, 'Type de document invalide');
            }

            // Verify ownership
            const vehicle = await this.db('vehicles')
                .where({ id: vehicleId, owner_id: req.user.userId, is_active: true })
                .first();
            if (!vehicle) return ResponseUtil.notFound(res, 'Véhicule non trouvé');

            if (!req.file) return ResponseUtil.badRequest(res, 'Aucun fichier envoyé');

            const fileUrl = `/uploads/vehicles/${req.file.filename}`;

            // Upsert: if a document of this type already exists, replace it
            const existing = await this.db('vehicle_documents')
                .where({ vehicle_id: vehicleId, type: documentType })
                .first();

            let doc;
            if (existing) {
                [doc] = await this.db('vehicle_documents')
                    .where({ id: existing.id })
                    .update({
                        file_url: fileUrl,
                        file_name: req.file.originalname,
                        status: 'pending',
                        rejection_reason: null,
                        uploaded_at: new Date(),
                        reviewed_at: null,
                        reviewed_by: null,
                    })
                    .returning('*');
            } else {
                [doc] = await this.db('vehicle_documents')
                    .insert({
                        vehicle_id: vehicleId,
                        type: documentType,
                        file_url: fileUrl,
                        file_name: req.file.originalname,
                        status: 'pending',
                    })
                    .returning('*');
            }

            ResponseUtil.created(res, doc, 'Document envoyé — en attente de vérification');
        } catch (error) {
            console.error('[UploadDocument Error]', error);
            ResponseUtil.error(res, 'Échec de l\'envoi du document');
        }
    };

    /** GET /vehicles/:id/documents */
    getDocuments = async (req, res) => {
        try {
            const docs = await this.db('vehicle_documents')
                .where({ vehicle_id: req.params.id })
                .orderBy('uploaded_at', 'desc');
            ResponseUtil.success(res, docs, 'Documents récupérés');
        } catch (error) {
            ResponseUtil.error(res, 'Échec de la récupération des documents');
        }
    };

    /* ════════════════════════════════════════════════════════════
     *  ADMIN — Document Review
     * ════════════════════════════════════════════════════════════ */

    /** GET /admin/documents?status=pending */
    getAllDocuments = async (req, res) => {
        try {
            const { status } = req.query;
            let query = this.db('vehicle_documents as vd')
                .join('vehicles as v', 'vd.vehicle_id', 'v.id')
                .join('users as u', 'v.owner_id', 'u.id')
                .select(
                    'vd.*',
                    'v.make as vehicle_make',
                    'v.model as vehicle_model',
                    'v.year as vehicle_year',
                    'u.first_name as driver_first_name',
                    'u.last_name as driver_last_name',
                    'u.phone as driver_phone',
                );

            if (status) query = query.where('vd.status', status);

            const docs = await query.orderBy('vd.uploaded_at', 'desc');
            ResponseUtil.success(res, docs, 'Documents récupérés');
        } catch (error) {
            console.error('[AdminGetDocuments Error]', error);
            ResponseUtil.error(res, 'Échec de la récupération');
        }
    };

    /** PATCH /admin/documents/:id/review */
    reviewDocument = async (req, res) => {
        try {
            const { status, rejectionReason } = req.body;
            if (!['approved', 'rejected'].includes(status)) {
                return ResponseUtil.badRequest(res, 'Statut invalide');
            }

            const [doc] = await this.db('vehicle_documents')
                .where({ id: req.params.id })
                .update({
                    status,
                    rejection_reason: status === 'rejected' ? (rejectionReason || 'Pas de raison fournie') : null,
                    reviewed_at: new Date(),
                    reviewed_by: req.user.userId,
                })
                .returning('*');

            if (!doc) return ResponseUtil.notFound(res, 'Document non trouvé');

            // If all 3 documents for this vehicle are approved, auto-verify the vehicle
            if (status === 'approved') {
                const allDocs = await this.db('vehicle_documents')
                    .where({ vehicle_id: doc.vehicle_id });
                const allApproved = allDocs.length >= 2 && allDocs.every(d => d.status === 'approved');
                if (allApproved) {
                    await this.db('vehicles')
                        .where({ id: doc.vehicle_id })
                        .update({ is_verified: true, verified_at: new Date(), updated_at: new Date() });
                }
            }

            ResponseUtil.success(res, doc, `Document ${status === 'approved' ? 'approuvé' : 'rejeté'}`);
        } catch (error) {
            console.error('[ReviewDocument Error]', error);
            ResponseUtil.error(res, 'Échec de la review');
        }
    };
}

module.exports = VehicleMediaController;
