/**
 * Vehicles Routes
 */
const { Router } = require('express');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { createVehicleSchema, updateVehicleSchema } = require('../validators/vehicle.validator');
const requireUuidParams = require('../middlewares/uuid-params.middleware');

module.exports = (controller, { upload }) => {
    const router = Router();
    requireUuidParams(router, 'id');

    router.get('/my-vehicles', authenticate, controller.myVehicles);
    router.post('/', authenticate, validate(createVehicleSchema), controller.create);
    router.put('/:id', authenticate, validate(updateVehicleSchema), controller.update);
    router.patch('/:id/set-primary', authenticate, controller.setPrimary);
    router.delete('/:id', authenticate, controller.delete);
    router.post('/upload-image', authenticate, upload.single('vehicleImage'), controller.uploadImage);

    return router;
};
