const DynamicPricingStrategy = require('../src/services/patterns/pricing/dynamic.pricing');

describe('Dynamic Pricing Engine', () => {
  let strategy;

  beforeEach(() => {
    strategy = new DynamicPricingStrategy();
  });

  test('Base case should return static multiplier 1.0', () => {
    const surge = strategy.calculateSurgeMultiplier({
      demandRatio: 1,
      isWeekend: false,
      isHoliday: false,
      weatherCondition: 'clear',
      routePopularity: 1,
      timeOfDay: 15 // 3 PM, non-rush hour
    });
    expect(surge).toBeCloseTo(1.0);
  });

  test('Morning rush hour adds 0.4', () => {
    const surge = strategy.calculateSurgeMultiplier({
      timeOfDay: 8, // 8 AM
      isWeekend: false
    });
    expect(surge).toBeCloseTo(1.4);
  });

  test('Holiday surge adds logic properly', () => {
    const surge = strategy.calculateSurgeMultiplier({
      isHoliday: true,
      timeOfDay: 15,
      isWeekend: false
    });
    expect(surge).toBeCloseTo(1.15); // +15% per requirements
  });

  test('Weather modifiers apply correctly', () => {
    const rainSurge = strategy.calculateSurgeMultiplier({
      weatherCondition: 'rain',
      timeOfDay: 15,
      isWeekend: false
    });
    expect(rainSurge).toBeCloseTo(1.10); // +10%

    const stormSurge = strategy.calculateSurgeMultiplier({
      weatherCondition: 'storm',
      timeOfDay: 15,
      isWeekend: false
    });
    expect(stormSurge).toBeCloseTo(1.15); // +15%
    
    const heatSurge = strategy.calculateSurgeMultiplier({
      weatherCondition: 'extreme_heat',
      timeOfDay: 15,
      isWeekend: false
    });
    expect(heatSurge).toBeCloseTo(1.05); // +5%
  });

  test('Combines multiple surge factors but caps at maximum', () => {
    const SurgeExtreme = strategy.calculateSurgeMultiplier({
      demandRatio: 10,       // super high demand -> 2.0x effectively
      timeOfDay: 8,          // rush hour          -> +0.4
      isHoliday: true,       // holiday            -> +0.15
      weatherCondition: 'storm', // storm          -> +0.15
      isWeekend: false
    });
    
    // Calculated theoretical = 1.0 + approx 9 * 0.5 (capped) = huge
    // Should cap at 3.0x maxSurgeMultiplier
    expect(SurgeExtreme).toBeCloseTo(3.0);
  });

  test('Weekend surge adds 0.1', () => {
    const surge = strategy.calculateSurgeMultiplier({
      isWeekend: true,
      timeOfDay: 15
    });
    expect(surge).toBeCloseTo(1.1);
  });

  test('Afternoon rush hour adds 0.3', () => {
    const surge = strategy.calculateSurgeMultiplier({
      timeOfDay: 17, // 5 PM
      isWeekend: false
    });
    expect(surge).toBeCloseTo(1.3);
  });
});
