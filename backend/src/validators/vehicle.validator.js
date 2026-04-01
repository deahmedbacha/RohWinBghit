/**
 * Vehicle Validators — Zod schemas for vehicle routes
 */
const { z } = require('zod');

const createVehicleSchema = z.object({
    make: z.string().min(1).max(50),
    model: z.string().min(1).max(50),
    year: z.number().int().min(1990).max(new Date().getFullYear() + 1).optional(),
    color: z.string().max(30).optional(),
    condition: z.enum(['excellent', 'bon', 'moyen', 'mauvais']).optional(),
    licensePlate: z.string().min(1, 'License plate is required').max(20),
    condition: z.enum(['new', 'excellent', 'good', 'fair']).optional().default('good'),
    vehicleType: z.enum(['economy', 'standard', 'comfort', 'premium']).optional().default('standard'),
    seats: z.number().int().min(1).max(9).optional().default(4),
    luggageCapacity: z.number().int().min(0).max(10).optional(),
    hasAc: z.boolean().optional(),
    hasWifi: z.boolean().optional(),
    allowsPets: z.boolean().optional(),
    allowsSmoking: z.boolean().optional(),
    imageUrl: z.string().optional(),
});

const updateVehicleSchema = z.object({
    make: z.string().min(1).max(50).optional(),
    model: z.string().min(1).max(50).optional(),
    year: z.number().int().min(1990).max(new Date().getFullYear() + 1).optional(),
    color: z.string().max(30).optional(),
    condition: z.enum(['excellent', 'bon', 'moyen', 'mauvais']).optional(),
    licensePlate: z.string().max(20).optional(),
    condition: z.enum(['new', 'excellent', 'good', 'fair']).optional(),
    vehicleType: z.enum(['economy', 'standard', 'comfort', 'premium']).optional(),
    seats: z.number().int().min(1).max(9).optional(),
    luggageCapacity: z.number().int().min(0).max(10).optional(),
    hasAc: z.boolean().optional(),
    hasWifi: z.boolean().optional(),
    allowsPets: z.boolean().optional(),
    allowsSmoking: z.boolean().optional(),
    imageUrl: z.string().optional(),
}).refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
});

module.exports = { createVehicleSchema, updateVehicleSchema };
