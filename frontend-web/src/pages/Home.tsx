import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { format } from 'date-fns';

// Import Assets directly
import heroBg from '../Image/screen5.png';
import mainBg from '../Image/maqam_echahid_zellige_pattern.png';
// Using a random screen as placeholder if Aicha is missing, or Aicha if copied.
// safest is to use the pattern or handle the import safely but standard import assumes it exists.
import securityImg from '../Image/screen6.png';

const Home = () => {
  const navigate = useNavigate();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState('');
  const [seats, setSeats] = useState(1);

  const wilayas = [
    { code: "01", name: "Adrar" }, { code: "02", name: "Chlef" }, { code: "03", name: "Laghouat" },
    { code: "04", name: "Oum El Bouaghi" }, { code: "05", name: "Batna" }, { code: "06", name: "Béjaïa" },
    { code: "07", name: "Biskra" }, { code: "08", name: "Béchar" }, { code: "09", name: "Blida" },
    { code: "10", name: "Bouira" }, { code: "11", name: "Tamanrasset" }, { code: "12", name: "Tébessa" },
    { code: "13", name: "Tlemcen" }, { code: "14", name: "Tiaret" }, { code: "15", name: "Tizi Ouzou" },
    { code: "16", name: "Alger" }, { code: "17", name: "Djelfa" }, { code: "18", name: "Jijel" },
    { code: "19", name: "Sétif" }, { code: "20", name: "Saïda" }, { code: "21", name: "Skikda" },
    { code: "22", name: "Sidi Bel Abbès" }, { code: "23", name: "Annaba" }, { code: "24", name: "Guelma" },
    { code: "25", name: "Constantine" }, { code: "26", name: "Médéa" }, { code: "27", name: "Mostaganem" },
    { code: "28", name: "M'Sila" }, { code: "29", name: "Mascara" }, { code: "30", name: "Ouargla" },
    { code: "31", name: "Oran" }, { code: "32", name: "El Bayadh" }, { code: "33", name: "Illizi" },
    { code: "34", name: "Bordj Bou Arréridj" }, { code: "35", name: "Boumerdès" }, { code: "36", name: "El Tarf" },
    { code: "37", name: "Tindouf" }, { code: "38", name: "Tissemsilt" }, { code: "39", name: "El Oued" },
    { code: "40", name: "Khenchela" }, { code: "41", name: "Souk Ahras" }, { code: "42", name: "Tipaza" },
    { code: "43", name: "Mila" }, { code: "44", name: "Aïn Defla" }, { code: "45", name: "Naâma" },
    { code: "46", name: "Aïn Témouchent" }, { code: "47", name: "Ghardaïa" }, { code: "48", name: "Relizane" },
    { code: "49", name: "El M'Ghair" }, { code: "50", name: "Touggourt" }, { code: "51", name: "Djanet" },
    { code: "52", name: "Aïn Salah" }, { code: "53", name: "Aïn Guezzam" }, { code: "54", name: "Timimoun" },
    { code: "55", name: "Bordj Badji Mokhtar" }, { code: "56", name: "Ouled Djellal" }, { code: "57", name: "Béni Abbès" },
    { code: "58", name: "In Salah" },
    { code: "59", name: "Aflou" }, { code: "60", name: "El Abiodh Sidi Cheikh" }, { code: "61", name: "El Aricha" },
    { code: "62", name: "El Kantara" }, { code: "63", name: "Barika" }, { code: "64", name: "Bou Saâda" },
    { code: "65", name: "Bir El Ater" }, { code: "66", name: "Ksar El Boukhari" }, { code: "67", name: "Ksar Chellala" },
    { code: "68", name: "Aïn Oussara" }, { code: "69", name: "Messaad" }
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    if (date) params.append('date', date);
    params.append('seats', seats.toString());
    navigate(`/trips/search?${params.toString()}`);
  };

  return (
    <div className="font-sans antialiased text-slate-800 min-h-screen flex flex-col relative bg-white zellige-pattern">


      {/* No extra overlay needed if opacity is set directly on the image vs white bg */}
      {/* HEADER */}
      <header className="bg-white/10 backdrop-blur-md sticky top-0 z-50 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Link to="/" className="flex items-center gap-3 cursor-pointer">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-green to-brand-dark flex items-center justify-center text-white shadow-glow transform rotate-3">
                <span className="material-symbols-outlined text-2xl">commute</span>
              </div>
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">Roh<span className="text-brand-green">Win</span>Bghit</span>
            </Link>

            <nav className="hidden md:flex items-center gap-10">
              <Link to="/trips/search" className="flex items-center gap-2 text-slate-600 hover:text-brand-green transition-colors font-semibold text-sm uppercase tracking-wide">
                <span className="material-symbols-outlined text-xl">search</span>
                Rechercher
              </Link>
              <Link to="/driver/publish" className="flex items-center gap-2 text-slate-600 hover:text-brand-green transition-colors font-semibold text-sm uppercase tracking-wide">
                <span className="material-symbols-outlined text-xl">add_circle</span>
                Publier un trajet
              </Link>
            </nav>

            <div className="hidden md:flex items-center gap-4">
              <Link to="/login" className="text-slate-600 hover:text-brand-green font-bold text-sm">Connexion</Link>
              <Link to="/register" className="bg-white text-brand-green border-2 border-brand-green px-6 py-2.5 rounded-full font-bold text-sm hover:bg-brand-green hover:text-white transition-all shadow-sm">
                Inscription
              </Link>
            </div>

            <div className="md:hidden flex items-center">
              <button className="text-slate-600 hover:text-brand-green">
                <span className="material-symbols-outlined text-3xl">menu</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative w-full h-[650px] flex items-center justify-center overflow-hidden bg-slate-900">
        <div className="absolute inset-0 z-0">
          <div
            className="w-full h-full bg-cover bg-center"
            style={{ backgroundImage: `url(${heroBg})` }}
          ></div>
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/80 to-brand-dark/40 mix-blend-multiply"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent"></div>
          {/* Pattern Overlay */}
          <div
            className="absolute inset-0 z-0 opacity-20 bg-cover bg-center mix-blend-overlay"
            style={{ backgroundImage: `url(${mainBg})` }}
          ></div>
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 flex flex-col items-center gap-10 mt-6">
          <div className="text-center">
            <h1 className="text-4xl md:text-7xl font-extrabold text-white text-center drop-shadow-lg tracking-tight leading-none mb-4">
              Voyagez en Algérie, <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-orange to-yellow-400">Ensemble.</span>
            </h1>
            <p className="text-slate-200 text-lg md:text-xl max-w-2xl mx-auto font-medium drop-shadow-md">
              La communauté de covoiturage la plus fiable reliant Alger, Oran, Constantine et au-delà. Économisez, rencontrez, voyagez.
            </p>
          </div>

          <div className="w-full max-w-6xl bg-white rounded-2xl shadow-xl p-3 mt-8 transform transition-all hover:scale-[1.01]">
            <form onSubmit={handleSearch} className="flex flex-col lg:flex-row items-stretch divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
              <div className="flex-1 px-6 py-4 lg:py-3 hover:bg-green-50 transition-colors rounded-xl group search-input-group flex items-center gap-4">
                <span className="material-symbols-outlined text-slate-400 group-focus-within:text-brand-green text-2xl">my_location</span>
                <div className="flex flex-col w-full">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-0.5">Départ</label>
                  <select
                    className="w-full bg-transparent border-none p-0 text-slate-900 focus:ring-0 font-bold text-lg leading-tight outline-none appearance-none cursor-pointer"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                  >
                    <option value="" disabled className="text-slate-400">Wilaya de départ</option>
                    {wilayas.map((wilaya) => (
                      <option key={wilaya.code} value={wilaya.name}>{wilaya.code} - {wilaya.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex-1 px-6 py-4 lg:py-3 hover:bg-green-50 transition-colors rounded-xl group search-input-group flex items-center gap-4">
                <span className="material-symbols-outlined text-slate-400 group-focus-within:text-brand-green text-2xl">location_on</span>
                <div className="flex flex-col w-full">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-0.5">Destination</label>
                  <select
                    className="w-full bg-transparent border-none p-0 text-slate-900 focus:ring-0 font-bold text-lg leading-tight outline-none appearance-none cursor-pointer"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                  >
                    <option value="" disabled className="text-slate-400">Wilaya d'arrivée</option>
                    {wilayas.map((wilaya) => (
                      <option key={wilaya.code} value={wilaya.name}>{wilaya.code} - {wilaya.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex-[0.6] px-6 py-4 lg:py-3 hover:bg-green-50 transition-colors rounded-xl group search-input-group flex items-center gap-4">
                <span className="material-symbols-outlined text-slate-400 group-focus-within:text-brand-green text-2xl">calendar_month</span>
                <div className="flex flex-col w-full">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-0.5">Date</label>
                  <input
                    className="w-full bg-transparent border-none p-0 text-slate-900 placeholder-slate-400 focus:ring-0 font-bold text-lg leading-tight outline-none"
                    onFocus={(e) => (e.target.type = 'date')}
                    onBlur={(e) => (e.target.type = 'text')}
                    placeholder="Aujourd'hui"
                    type="text"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex-[0.4] px-6 py-4 lg:py-3 hover:bg-green-50 transition-colors rounded-xl group search-input-group flex items-center gap-4">
                <span className="material-symbols-outlined text-slate-400 group-focus-within:text-brand-green text-2xl">group</span>
                <div className="flex flex-col w-full">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-0.5">Passagers</label>
                  <input
                    className="w-full bg-transparent border-none p-0 text-slate-900 placeholder-slate-400 focus:ring-0 font-bold text-lg leading-tight outline-none"
                    min="1"
                    type="number"
                    value={seats}
                    onChange={(e) => setSeats(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="p-2 lg:pl-4 flex items-center">
                <button
                  type="submit"
                  className="w-full lg:w-auto h-full px-10 bg-brand-green hover:bg-brand-dark text-white rounded-xl font-bold text-lg shadow-lg shadow-brand-green/30 transition-all flex items-center justify-center gap-2"
                >
                  Rechercher
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* STATS SECTION */}
      <section className="py-12 bg-white/60 backdrop-blur-md relative z-10 -mt-10 mx-4 max-w-6xl lg:mx-auto rounded-3xl shadow-xl border border-white/20">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          <div className="p-6 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-full bg-brand-light flex items-center justify-center mb-4 text-brand-green">
              <span className="material-symbols-outlined text-4xl">group</span>
            </div>
            <h3 className="text-3xl font-extrabold text-slate-900">2M+</h3>
            <p className="text-slate-500 font-medium mt-1">Membres de confiance</p>
          </div>
          <div className="p-6 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-full bg-brand-light flex items-center justify-center mb-4 text-brand-green">
              <span className="material-symbols-outlined text-4xl">savings</span>
            </div>
            <h3 className="text-3xl font-extrabold text-slate-900">40%</h3>
            <p className="text-slate-500 font-medium mt-1">D'économies</p>
          </div>
          <div className="p-6 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-full bg-brand-light flex items-center justify-center mb-4 text-brand-green">
              <span className="material-symbols-outlined text-4xl">eco</span>
            </div>
            <h3 className="text-3xl font-extrabold text-slate-900">100%</h3>
            <p className="text-slate-500 font-medium mt-1">Voyage Éco-responsable</p>
          </div>
        </div>
      </section>

      {/* POPULAR DESTINATIONS */}
      <section className="py-24 relative z-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-end mb-12 gap-4">
            <div>
              <span className="text-brand-orange font-bold tracking-wider uppercase text-sm mb-2 block">Découvrir l'Algérie</span>
              <h2 className="text-4xl font-extrabold text-slate-900">Destinations Populaires</h2>
              <p className="text-slate-500 mt-3 text-lg">Trajets quotidiens vers les plus grandes villes.</p>
            </div>
            <Link to="/trips/search" className="hidden md:inline-flex items-center text-brand-green font-bold text-lg hover:text-brand-dark transition-colors border-b-2 border-transparent hover:border-brand-green">
              Voir tous les trajets <span className="material-symbols-outlined ml-2">arrow_forward</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Cards with generic patterns/colors instead of external images */}
            {[
              { from: 'Oran', to: 'Alger', price: '1,200 DA', time: '4h 30m' },
              { from: 'Constantine', to: 'Annaba', price: '600 DA', time: '2h 15m' },
              { from: 'Tlemcen', to: 'Oran', price: '450 DA', time: '1h 45m' },
              { from: 'Sétif', to: 'Alger', price: '900 DA', time: '3h 10m' },
              { from: 'Ghardaia', to: 'Alger', price: '1,800 DA', time: '7h 00m' },
              { from: 'Béjaïa', to: 'Alger', price: '800 DA', time: '3h 45m' }
            ].map((trip, idx) => (
              <Link to={`/trips/search?to=${trip.to}`} key={idx} className="group bg-white/40 backdrop-blur-md rounded-2xl p-6 border border-white/30 shadow-lg card-3d relative overflow-hidden transition-all hover:-translate-y-1 hover:shadow-2xl hover:bg-white/60">
                <div className="absolute top-0 right-0 w-32 h-32 bg-brand-light rounded-bl-full -mr-16 -mt-16 z-0 transition-transform group-hover:scale-150 duration-500"></div>

                {/* Visual Pattern overlay instead of photo */}
                <div
                  className="absolute bottom-0 left-0 right-0 h-1/2 opacity-10 bg-cover pointer-events-none"
                  style={{ backgroundImage: `url(${mainBg})` }}
                ></div>

                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-xs uppercase tracking-wide">Route</span>
                      <span className="text-brand-green font-bold text-sm flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">schedule</span> {trip.time}
                      </span>
                    </div>
                    <div className="bg-brand-orange text-white px-4 py-1.5 rounded-full font-bold shadow-lg shadow-brand-orange/30">
                      {trip.price}
                    </div>
                  </div>
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start gap-4">
                      <div className="flex flex-col items-center gap-1 mt-1">
                        <div className="w-3 h-3 rounded-full bg-slate-900 ring-4 ring-slate-100"></div>
                        <div className="w-0.5 h-10 bg-slate-200 border-l border-dashed border-slate-300"></div>
                        <div className="w-3 h-3 rounded-full border-2 border-brand-orange bg-white"></div>
                      </div>
                      <div className="flex flex-col h-full justify-between gap-6">
                        <div>
                          <h4 className="text-xl font-bold text-slate-900">{trip.from}</h4>
                        </div>
                        <div>
                          <h4 className="text-xl font-bold text-slate-900">{trip.to}</h4>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex -space-x-2">
                      {/* Abstract Avatars */}
                      <div className="w-8 h-8 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-500">A</div>
                      <div className="w-8 h-8 rounded-full border-2 border-white bg-slate-300 flex items-center justify-center text-xs font-bold text-slate-500">K</div>
                      <div className="w-8 h-8 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">+3</div>
                    </div>
                    <span className="text-slate-400 group-hover:text-brand-green transition-colors material-symbols-outlined text-3xl">arrow_circle_right</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECURITY / INFO */}
      <section className="py-24 bg-brand-light/30 backdrop-blur-sm relative overflow-hidden">
        <div className="absolute -right-40 top-20 w-96 h-96 bg-brand-green/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -left-40 bottom-20 w-80 h-80 bg-brand-orange/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center gap-16 relative z-10">
          <div className="w-full md:w-1/2 relative">
            <div className="absolute -inset-4 bg-brand-green/20 rounded-[2rem] transform -rotate-3 blur-sm"></div>
            {/* Use generic placeholder or local image if present. Trying aicha.jpg or pattern */}
            <div className="relative rounded-[1.5rem] shadow-2xl w-full h-[500px] overflow-hidden bg-white">
              <div
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${securityImg})` }}
              ></div>
              {/* Fallback pattern overlay if image is small or specific */}
              <div className="absolute inset-0 bg-brand-green/10 mix-blend-multiply"></div>
            </div>

            <div className="absolute -bottom-6 -right-6 bg-white/80 backdrop-blur-md p-6 rounded-2xl shadow-xl flex items-center gap-4 border border-white/40">
              <div className="w-12 h-12 rounded-full bg-green-100/80 flex items-center justify-center text-brand-green">
                <span className="material-symbols-outlined text-2xl">verified</span>
              </div>
              <div>
                <div className="text-slate-900 font-bold text-lg">Conducteurs Vérifiés</div>
                <div className="text-slate-500 text-sm">Identité contrôlée</div>
              </div>
            </div>
          </div>

          <div className="w-full md:w-1/2 space-y-10">
            <div>
              <span className="text-brand-orange font-bold tracking-wider uppercase text-sm mb-2 block">Sécurité Avant Tout</span>
              <h2 className="text-4xl font-extrabold text-slate-900 mb-4">La confiance est notre devise</h2>
              <p className="text-slate-600 text-lg leading-relaxed">
                Nous avons construit une communauté basée sur la confiance. De la vérification d'identité à notre équipe de support 24/7, nous vous accompagnons à chaque kilomètre.
              </p>
            </div>

            <div className="grid gap-8">
              <div className="flex items-start gap-5">
                <div className="w-14 h-14 bg-white/60 backdrop-blur-md rounded-xl shadow-md flex items-center justify-center text-brand-green border border-white/40 flex-shrink-0">
                  <span className="material-symbols-outlined text-3xl">badge</span>
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xl mb-1">Vérification Stricte</h4>
                  <p className="text-slate-600 text-sm leading-relaxed">Chaque profil est vérifié. Les avis vous aident à choisir le compagnon de voyage idéal.</p>
                </div>
              </div>
              <div className="flex items-start gap-5">
                <div className="w-14 h-14 bg-white rounded-xl shadow-md flex items-center justify-center text-brand-green border border-brand-light flex-shrink-0">
                  <span className="material-symbols-outlined text-3xl">encrypted</span>
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xl mb-1">Paiements Sécurisés</h4>
                  <p className="text-slate-600 text-sm leading-relaxed">Payez en ligne ou en espèces. Notre système garantit l'équité pour tous.</p>
                </div>
              </div>
              <div className="flex items-start gap-5">
                <div className="w-14 h-14 bg-white rounded-xl shadow-md flex items-center justify-center text-brand-green border border-brand-light flex-shrink-0">
                  <span className="material-symbols-outlined text-3xl">headset_mic</span>
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xl mb-1">Support Local</h4>
                  <p className="text-slate-600 text-sm leading-relaxed">Notre équipe algérienne est disponible 7j/7 pour vous aider en Arabe, Français ou Anglais.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA SECTION */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="bg-white/30 backdrop-blur-xl rounded-3xl p-10 md:p-20 text-center relative overflow-hidden shadow-2xl border border-white/40">
          <div className="relative z-10">
            <h2 className="text-3xl md:text-5xl font-extrabold text-slate-900 mb-6">Vous prenez la route bientôt ?</h2>
            <p className="text-slate-800 text-lg md:text-xl max-w-2xl mx-auto mb-10">Partagez vos sièges vides, couvrez vos frais d'essence et faites de nouvelles rencontres.</p>
            <Link to="/driver/publish" className="inline-block bg-brand-green text-white font-bold py-4 px-10 rounded-full shadow-lg hover:shadow-glow hover:bg-green-500 transition-all transform hover:-translate-y-1 text-lg">
              Publier un trajet
            </Link>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <footer className="bg-white/80 backdrop-blur-md border-t border-white/20 pt-16 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-16">
            <div>
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 rounded-lg bg-brand-green flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-lg">commute</span>
                </div>
                <span className="text-xl font-bold text-slate-900">RohWinBghit</span>
              </div>
              <p className="text-sm text-slate-500 mb-6">Connecter les Algériens à travers des expériences de covoiturage sûres et conviviales.</p>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-lg">Top Trajets</h4>
              <ul className="space-y-3 text-sm text-slate-500 font-medium">
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Alger → Oran</Link></li>
                <li><Link to="/trips/search?to=Annaba" className="hover:text-brand-green transition-colors">Constantine → Annaba</Link></li>
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Setif → Alger</Link></li>
                <li><Link to="/trips/search?to=Alger" className="hover:text-brand-green transition-colors">Ghardaia → Alger</Link></li>
              </ul>
            </div>
            {/* ... Other footer columns ... */}
            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-lg">Entreprise</h4>
              <ul className="space-y-3 text-sm text-slate-500 font-medium">
                <li><a href="#" className="hover:text-brand-green transition-colors">À propos</a></li>
                <li><a href="#" className="hover:text-brand-green transition-colors">Comment ça marche</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-lg">Support</h4>
              <ul className="space-y-3 text-sm text-slate-500 font-medium">
                <li><a href="#" className="hover:text-brand-green transition-colors">Centre d'aide</a></li>
                <li className="flex items-center gap-2 mt-4">
                  <span className="w-2 h-2 rounded-full bg-green-500"></span>
                  <span className="text-green-600">Systèmes opérationnels</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-100 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="text-sm text-slate-400 font-medium">
              © 2026 RohWinBghit Inc. Fait avec ❤️ en Algérie.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
