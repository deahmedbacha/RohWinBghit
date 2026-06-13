/**
 * Driver Documents Controller
 *
 * Driving licence (recto/verso) + vehicle papers (carte grise, assurance)
 * uploaded by a driver from their profile. Files live in the PROTECTED
 * uploads dir and are streamed back only to the owner or an admin.
 *
 * Lifecycle: pending → approved | rejected. On rejection the driver gets a
 * notification telling them to re-upload; the document stays in the profile
 * until then. Re-uploading replaces the file and resets the status to pending.
 */
'use strict';

const path = require('path');
const fs = require('fs');
const ResponseUtil = require('../utils/response.util');
const NotificationService = require('../services/notification.service');

const VALID_TYPES = ['permis_recto', 'permis_verso', 'carte_grise', 'assurance'];

const TYPE_LABELS = {
    permis_recto: 'Permis de conduire (recto)',
    permis_verso: 'Permis de conduire (verso)',
    carte_grise: 'Carte grise',
    assurance: 'Assurance',
};

const PROTECTED_DIR = path.join(__dirname, '../../uploads/verifications');

const formatDoc = (d) => ({
    id: d.id,
    type: d.type,
    label: TYPE_LABELS[d.type] || d.type,
    fileName: d.file_name,
    status: d.status,
    rejectionReason: d.rejection_reason,
    uploadedAt: d.uploaded_at,
    reviewedAt: d.reviewed_at,
});

class DriverDocumentsController {
    constructor({ db }) {
        this.db = db;
    }

    /**
     * POST /api/driver/documents
     * multipart field: driver_document (single file)
     * body: { type }
     * Upserts the driver's document of this type and resets it to pending.
     */
    uploadDocument = async (req, res) => {
        try {
            const driverId = req.user.userId;
            const { type } = req.body;

            if (!VALID_TYPES.includes(type)) {
                return ResponseUtil.badRequest(res, 'Type de document invalide');
            }
            if (!req.file) {
                return ResponseUtil.badRequest(res, 'Aucun fichier envoyé');
            }

            const fileUrl = `/uploads/verifications/${req.file.filename}`;

            const existing = await this.db('driver_documents')
                .where({ driver_id: driverId, type })
                .first();

            let doc;
            if (existing) {
                // Replace the previous file on disk to avoid orphans
                try {
                    const oldPath = path.join(__dirname, '../../', existing.file_url);
                    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
                } catch { /* ignore fs errors */ }

                [doc] = await this.db('driver_documents')
                    .where({ id: existing.id })
                    .update({
                        file_url: fileUrl,
                        file_name: req.file.originalname,
                        status: 'pending',
                        rejection_reason: null,
                        uploaded_at: new Date(),
                        reviewed_at: null,
                        reviewed_by: null,
                        updated_at: new Date(),
                    })
                    .returning('*');
            } else {
                [doc] = await this.db('driver_documents')
                    .insert({
                        driver_id: driverId,
                        type,
                        file_url: fileUrl,
                        file_name: req.file.originalname,
                        status: 'pending',
                    })
                    .returning('*');
            }

            return ResponseUtil.created(res, formatDoc(doc), 'Document envoyé — en attente de vérification');
        } catch (error) {
            console.error('[DriverDocuments.upload]', error);
            return ResponseUtil.error(res, "Échec de l'envoi du document");
        }
    };

    /** GET /api/driver/documents — the driver's own documents */
    getMyDocuments = async (req, res) => {
        try {
            const docs = await this.db('driver_documents')
                .where({ driver_id: req.user.userId })
                .orderBy('uploaded_at', 'desc');
            return ResponseUtil.success(res, docs.map(formatDoc), 'Documents récupérés');
        } catch (error) {
            console.error('[DriverDocuments.getMine]', error);
            return ResponseUtil.error(res, 'Échec de la récupération des documents');
        }
    };

    /**
     * GET /api/driver/documents/:id/file
     * Streams the protected file. Owner or admin only.
     */
    streamFile = async (req, res) => {
        try {
            const doc = await this.db('driver_documents').where({ id: req.params.id }).first();
            if (!doc) return ResponseUtil.notFound(res, 'Document non trouvé');

            const isOwner = doc.driver_id === req.user.userId;
            const isAdmin = req.user.role === 'admin';
            if (!isOwner && !isAdmin) {
                return ResponseUtil.forbidden(res, 'Accès refusé');
            }

            // Resolve from the basename only — never trust a stored path for traversal
            const filePath = path.join(PROTECTED_DIR, path.basename(doc.file_url));
            if (!filePath.startsWith(PROTECTED_DIR) || !fs.existsSync(filePath)) {
                return ResponseUtil.notFound(res, 'Fichier introuvable');
            }

            return res.sendFile(filePath);
        } catch (error) {
            console.error('[DriverDocuments.streamFile]', error);
            return ResponseUtil.error(res, 'Échec de la récupération du fichier');
        }
    };

    /* ════════════════════════════════════════════════════════════
     *  ADMIN
     * ════════════════════════════════════════════════════════════ */

    /** GET /api/admin/driver-documents?status=pending */
    getAllForAdmin = async (req, res) => {
        try {
            const { status } = req.query;
            let q = this.db('driver_documents as dd')
                .join('users as u', 'dd.driver_id', 'u.id')
                .select(
                    'dd.*',
                    'u.first_name as driver_first_name',
                    'u.last_name as driver_last_name',
                    'u.phone as driver_phone',
                );
            if (status) q = q.where('dd.status', status);

            const docs = await q.orderBy('dd.uploaded_at', 'desc');
            return ResponseUtil.success(res, docs, 'Documents récupérés');
        } catch (error) {
            console.error('[DriverDocuments.getAllForAdmin]', error);
            return ResponseUtil.error(res, 'Échec de la récupération');
        }
    };

    /**
     * PATCH /api/admin/driver-documents/:id/review
     * body: { status: approved|rejected, rejectionReason? }
     * Sends the driver a notification; rejection asks them to re-upload.
     */
    reviewDocument = async (req, res) => {
        try {
            const { status, rejectionReason } = req.body;
            if (!['approved', 'rejected'].includes(status)) {
                return ResponseUtil.badRequest(res, 'Statut invalide');
            }

            const [doc] = await this.db('driver_documents')
                .where({ id: req.params.id })
                .update({
                    status,
                    rejection_reason: status === 'rejected' ? (rejectionReason || 'Document illisible ou non conforme.') : null,
                    reviewed_at: new Date(),
                    reviewed_by: req.user.userId,
                    updated_at: new Date(),
                })
                .returning('*');

            if (!doc) return ResponseUtil.notFound(res, 'Document non trouvé');

            const label = TYPE_LABELS[doc.type] || 'Document';
            if (status === 'approved') {
                await NotificationService.dispatch(this.db, {
                    userId: doc.driver_id,
                    type: 'document_approved',
                    title: 'Document validé ✅',
                    message: `Votre document « ${label} » a été validé.`,
                    data: { documentId: doc.id, type: doc.type, status },
                    actionUrl: '/driver/documents',
                });
            } else {
                await NotificationService.dispatch(this.db, {
                    userId: doc.driver_id,
                    type: 'document_rejected',
                    title: 'Document refusé ❌',
                    message: `Votre document « ${label} » a été refusé : ${doc.rejection_reason} Merci de le renvoyer.`,
                    data: { documentId: doc.id, type: doc.type, status, reason: doc.rejection_reason },
                    actionUrl: '/driver/documents',
                });
            }

            return ResponseUtil.success(res, formatDoc(doc), `Document ${status === 'approved' ? 'approuvé' : 'rejeté'}`);
        } catch (error) {
            console.error('[DriverDocuments.review]', error);
            return ResponseUtil.error(res, 'Échec de la review');
        }
    };
}

module.exports = DriverDocumentsController;
