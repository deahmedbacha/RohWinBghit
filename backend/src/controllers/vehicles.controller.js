/**
 * Vehicles Controller
 */
const logger = require('../config/logger');
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');

const VEHICLE_CREATE_FIELDS = [
    'make', 'model', 'condition', 'color', 'licensePlate', 'vehicleType',
    'seats', 'luggageCapacity', 'hasAc', 'hasWifi', 'allowsPets', 'allowsSmoking',
    'year', 'imageUrl',
];

const VEHICLE_UPDATE_FIELDS = [...VEHICLE_CREATE_FIELDS];

class VehiclesController {
    constructor({ db, vehicleModel, upload }) {
        this.db = db;
        this.vehicleModel = vehicleModel;
        this.upload = upload;
    }

    myVehicles = async (req, res) => {
        try {
            const vehicles = await this.db('vehicles').where({ owner_id: req.user.userId, is_active: true });
            const formatted = vehicles.map(v => this.vehicleModel.format(v));
            ResponseUtil.success(res, formatted, 'Vehicles retrieved');
        } catch (error) {
            logger.error('[MyVehicles Error]', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Failed to get vehicles');
        }
    };

    create = async (req, res) => {
        try {
            const safeData = pickAllowedFields(req.body, VEHICLE_CREATE_FIELDS);
            const vehicleData = {
                ...safeData,
                ownerId: req.user.userId,
            };

            const vehicle = await this.vehicleModel.create(vehicleData);
            ResponseUtil.created(res, vehicle, 'Vehicle added successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to add vehicle');
        }
    };

    update = async (req, res) => {
        try {
            // 1. D'abord vérifier que le véhicule appartient bien à l'utilisateur
            const existingVehicle = await this.db('vehicles')
                .where({ id: req.params.id, owner_id: req.user.userId })
                .first();

            if (!existingVehicle) {
                return ResponseUtil.notFound(res, 'Véhicule non trouvé ou non autorisé');
            }

            // 2. Vérifier si déjà vérifié (blocage modification)
            if (existingVehicle.is_verified) {
                return ResponseUtil.error(res, 'Vous ne pouvez pas modifier un véhicule déjà vérifié par l\'administration.', 403);
            }

            // 3. Extraire les données autorisées
            const safeData = pickAllowedFields(req.body, VEHICLE_UPDATE_FIELDS);

            // 4. Utiliser le MODÈLE pour la mise à jour (gère le cryptage/formatage)
            const updatedVehicle = await this.vehicleModel.update(req.params.id, safeData);

            ResponseUtil.success(res, updatedVehicle, 'Véhicule mis à jour avec succès');
        } catch (error) {
            logger.error('[VehicleUpdate Error]', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Échec de la mise à jour du véhicule');
        }
    };

    setPrimary = async (req, res) => {
        try {
            // Check ownership
            const vehicle = await this.db('vehicles').where({ id: req.params.id, owner_id: req.user.userId }).first();
            if (!vehicle) return ResponseUtil.notFound(res, 'Véhicule non trouvé');

            // Reset all to false for this user
            await this.db('vehicles').where({ owner_id: req.user.userId }).update({ is_primary: false });
            
            // Set the selected one to true
            await this.db('vehicles').where({ id: req.params.id }).update({ is_primary: true });

            ResponseUtil.success(res, null, 'Véhicule principal configuré avec succès');
        } catch (error) {
            logger.error('[SetPrimary Error]', { error: error.message, stack: error.stack });
            ResponseUtil.error(res, 'Échec de la configuration du véhicule principal');
        }
    };

    delete = async (req, res) => {
        try {
            const deleted = await this.db('vehicles')
                .where({ id: req.params.id, owner_id: req.user.userId })
                .del();

            if (!deleted) {
                return ResponseUtil.notFound(res, 'Vehicle not found or unauthorized');
            }
            ResponseUtil.success(res, null, 'Vehicle deleted successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to delete vehicle');
        }
    };

    uploadImage = async (req, res) => {
        try {
            if (!req.file) {
                return ResponseUtil.badRequest(res, 'No image file uploaded');
            }
            const imageUrl = `/uploads/vehicles/${req.file.filename}`;
            ResponseUtil.success(res, { imageUrl }, 'Image uploaded successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to upload image');
        }
    };
}

module.exports = VehiclesController;
