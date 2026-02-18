/**
 * Vehicles Controller
 */
const ResponseUtil = require('../utils/response.util');
const pickAllowedFields = require('../utils/pick-fields.util');

const VEHICLE_CREATE_FIELDS = [
    'make', 'model', 'year', 'color', 'licensePlate', 'vehicleType',
    'seats', 'luggageCapacity', 'hasAc', 'hasWifi', 'allowsPets', 'allowsSmoking',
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
            const vehicles = await this.db('vehicles').where({ owner_id: req.user.userId });
            ResponseUtil.success(res, vehicles, 'Vehicles retrieved');
        } catch (error) {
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
            ResponseUtil.error(res, 'Failed to add vehicle: ' + error.message);
        }
    };

    update = async (req, res) => {
        try {
            const safeData = pickAllowedFields(req.body, VEHICLE_UPDATE_FIELDS);

            const [vehicle] = await this.db('vehicles')
                .where({ id: req.params.id, owner_id: req.user.userId })
                .update({ ...safeData, updated_at: new Date() })
                .returning('*');

            if (!vehicle) {
                return ResponseUtil.notFound(res, 'Vehicle not found or unauthorized');
            }
            ResponseUtil.success(res, vehicle, 'Vehicle updated successfully');
        } catch (error) {
            ResponseUtil.error(res, 'Failed to update vehicle');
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
            ResponseUtil.error(res, 'Failed to upload image: ' + error.message);
        }
    };
}

module.exports = VehiclesController;
