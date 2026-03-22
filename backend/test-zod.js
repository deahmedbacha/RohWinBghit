const { z } = require('zod');
const createVehicleSchema = z.object({
    make: z.string().min(1).max(50),
    model: z.string().min(1).max(50),
    year: z.number().int().min(1990).max(new Date().getFullYear() + 1).optional(),
    color: z.string().max(30).optional(),
    licensePlate: z.string().min(1, 'License plate is required').max(20),
    vehicleType: z.enum(['economy', 'standard', 'comfort', 'premium']).optional().default('standard'),
    seats: z.number().int().min(1).max(9).optional().default(4),
    luggageCapacity: z.number().int().min(0).max(10).optional(),
    hasAc: z.boolean().optional(),
    hasWifi: z.boolean().optional(),
    allowsPets: z.boolean().optional(),
    allowsSmoking: z.boolean().optional(),
});

const data = {
  make: "Toyota",
  model: "Corolla",
  color: "",
  condition: "bon",
  licensePlate: "123456-116-31",
  seats: 4
};

const res = createVehicleSchema.safeParse(data);
console.log(JSON.stringify(res, null, 2));
