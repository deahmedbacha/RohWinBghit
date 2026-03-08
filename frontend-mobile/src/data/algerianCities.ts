export interface AlgerianCity {
    id: string;
    name: string;
    nameAr: string;
    wilayaCode: string;
    wilayaName: string;
    latitude: number;
    longitude: number;
}

// A curated list of major Algerian cities frequently used as intercity stops
export const algerianCities: AlgerianCity[] = [
    { id: '1', name: 'Alger', nameAr: 'الجزائر', wilayaCode: '16', wilayaName: 'Alger', latitude: 36.7525, longitude: 3.04197 },
    { id: '2', name: 'Oran', nameAr: 'وهران', wilayaCode: '31', wilayaName: 'Oran', latitude: 35.6911, longitude: -0.64167 },
    { id: '3', name: 'Constantine', nameAr: 'قسنطينة', wilayaCode: '25', wilayaName: 'Constantine', latitude: 36.365, longitude: 6.61472 },
    { id: '4', name: 'Annaba', nameAr: 'عنابة', wilayaCode: '23', wilayaName: 'Annaba', latitude: 36.9, longitude: 7.76667 },
    { id: '5', name: 'Blida', nameAr: 'البليدة', wilayaCode: '09', wilayaName: 'Blida', latitude: 36.47004, longitude: 2.8277 },
    { id: '6', name: 'Batna', nameAr: 'باتنة', wilayaCode: '05', wilayaName: 'Batna', latitude: 35.55597, longitude: 6.17414 },
    { id: '7', name: 'Djelfa', nameAr: 'الجلفة', wilayaCode: '17', wilayaName: 'Djelfa', latitude: 34.67279, longitude: 3.263 },
    { id: '8', name: 'Sétif', nameAr: 'سطيف', wilayaCode: '19', wilayaName: 'Sétif', latitude: 36.19112, longitude: 5.40898 },
    { id: '9', name: 'Sidi Bel Abbès', nameAr: 'سيدي بلعباس', wilayaCode: '22', wilayaName: 'Sidi Bel Abbès', latitude: 35.19802, longitude: -0.63022 },
    { id: '10', name: 'Biskra', nameAr: 'بسكرة', wilayaCode: '07', wilayaName: 'Biskra', latitude: 34.84379, longitude: 5.7275 },
    { id: '11', name: 'Tébessa', nameAr: 'تبسة', wilayaCode: '12', wilayaName: 'Tébessa', latitude: 35.40417, longitude: 8.12417 },
    { id: '12', name: 'El Oued', nameAr: 'الوادي', wilayaCode: '39', wilayaName: 'El Oued', latitude: 33.36831, longitude: 6.86326 },
    { id: '13', name: 'Skikda', nameAr: 'سكيكدة', wilayaCode: '21', wilayaName: 'Skikda', latitude: 36.87617, longitude: 5.92306 },
    { id: '14', name: 'Tiaret', nameAr: 'تيارت', wilayaCode: '14', wilayaName: 'Tiaret', latitude: 35.37103, longitude: 1.31699 },
    { id: '15', name: 'Béjaïa', nameAr: 'بجاية', wilayaCode: '06', wilayaName: 'Béjaïa', latitude: 36.75587, longitude: 5.08433 },
    { id: '16', name: 'Tlemcen', nameAr: 'تلمسان', wilayaCode: '13', wilayaName: 'Tlemcen', latitude: 34.87833, longitude: -1.315 },
    { id: '17', name: 'Ouargla', nameAr: 'ورقلة', wilayaCode: '30', wilayaName: 'Ouargla', latitude: 31.94932, longitude: 5.32522 },
    { id: '18', name: 'Béchar', nameAr: 'بشار', wilayaCode: '08', wilayaName: 'Béchar', latitude: 31.61667, longitude: -2.21667 },
    { id: '19', name: 'Mostaganem', nameAr: 'مستغانم', wilayaCode: '27', wilayaName: 'Mostaganem', latitude: 35.93115, longitude: 0.08918 },
    { id: '20', name: 'Bordj Bou Arreridj', nameAr: 'برج بوعريريج', wilayaCode: '34', wilayaName: 'Bordj Bou Arreridj', latitude: 36.07321, longitude: 4.76108 },
    { id: '21', name: 'Chlef', nameAr: 'الشلف', wilayaCode: '02', wilayaName: 'Chlef', latitude: 36.16525, longitude: 1.33452 },
    { id: '22', name: 'Souk Ahras', nameAr: 'سوق أهراس', wilayaCode: '41', wilayaName: 'Souk Ahras', latitude: 36.28639, longitude: 7.95111 },
    { id: '23', name: 'Médéa', nameAr: 'المدية', wilayaCode: '26', wilayaName: 'Médéa', latitude: 36.26417, longitude: 2.75393 },
    { id: '24', name: 'El Eulma', nameAr: 'العلمة', wilayaCode: '19', wilayaName: 'Sétif', latitude: 36.15281, longitude: 5.69016 },
    { id: '25', name: 'Touggourt', nameAr: 'تقرت', wilayaCode: '30', wilayaName: 'Ouargla', latitude: 33.10912, longitude: 6.05796 },
    { id: '26', name: 'Ghardaïa', nameAr: 'غرداية', wilayaCode: '47', wilayaName: 'Ghardaïa', latitude: 32.49094, longitude: 3.67347 },
    { id: '27', name: 'Saïda', nameAr: 'سعيدة', wilayaCode: '20', wilayaName: 'Saïda', latitude: 34.83033, longitude: 0.15171 },
    { id: '28', name: 'Laghouat', nameAr: 'الأغواط', wilayaCode: '03', wilayaName: 'Laghouat', latitude: 33.8, longitude: 2.86514 },
    { id: '29', name: 'M\'Sila', nameAr: 'المسيلة', wilayaCode: '28', wilayaName: 'M\'Sila', latitude: 35.70583, longitude: 4.54194 },
    { id: '30', name: 'Jijel', nameAr: 'جيجل', wilayaCode: '18', wilayaName: 'Jijel', latitude: 36.82055, longitude: 5.76671 },
    { id: '31', name: 'Relizane', nameAr: 'غليزان', wilayaCode: '48', wilayaName: 'Relizane', latitude: 35.73734, longitude: 0.55599 },
    { id: '32', name: 'Guelma', nameAr: 'قالمة', wilayaCode: '24', wilayaName: 'Guelma', latitude: 36.46214, longitude: 7.42608 },
    { id: '33', name: 'Aïn Beïda', nameAr: 'عين البيضاء', wilayaCode: '04', wilayaName: 'Oum El Bouaghi', latitude: 35.79361, longitude: 7.39167 },
    { id: '34', name: 'Khenchela', nameAr: 'خنشلة', wilayaCode: '40', wilayaName: 'Khenchela', latitude: 35.43583, longitude: 7.14333 },
    { id: '35', name: 'Bousaada', nameAr: 'بوسعادة', wilayaCode: '28', wilayaName: 'M\'Sila', latitude: 35.21206, longitude: 4.18181 },
    { id: '36', name: 'Mascara', nameAr: 'معسكر', wilayaCode: '29', wilayaName: 'Mascara', latitude: 35.39664, longitude: 0.14027 },
    { id: '37', name: 'Tindouf', nameAr: 'تندوف', wilayaCode: '37', wilayaName: 'Tindouf', latitude: 27.67111, longitude: -8.14744 },
    { id: '38', name: 'Tissemsilt', nameAr: 'تيسمسيلت', wilayaCode: '38', wilayaName: 'Tissemsilt', latitude: 35.60722, longitude: 1.81081 },
    { id: '39', name: 'Illizi', nameAr: 'إيليزي', wilayaCode: '33', wilayaName: 'Illizi', latitude: 26.48333, longitude: 8.46667 },
    { id: '40', name: 'Tamanrasset', nameAr: 'تمنراست', wilayaCode: '11', wilayaName: 'Tamanrasset', latitude: 22.785, longitude: 5.52278 }
];

export const searchCities = (query: string): AlgerianCity[] => {
    if (!query) return [];
    const normalizedQuery = query.toLowerCase().trim();
    return algerianCities.filter(city =>
        city.name.toLowerCase().includes(normalizedQuery) ||
        city.nameAr.includes(normalizedQuery) ||
        city.wilayaName.toLowerCase().includes(normalizedQuery)
    ).slice(0, 5); // Limit suggestions to 5
};
