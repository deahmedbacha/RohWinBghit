import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { adminApi } from '../../../services/api'

const AdminSettings = () => {
    const [activeSection, setActiveSection] = useState('general')
    const [platformName, setPlatformName] = useState('RohWinBghit')
    const [language, setLanguage] = useState('fr')
    const [currency] = useState('DZD')
    const [commission, setCommission] = useState(10)
    const [minPrice, setMinPrice] = useState(200)
    const [maxPrice, setMaxPrice] = useState(15000)
    const [toggles, setToggles] = useState<Record<string, boolean>>({
        mandatoryVerification: true,
        rateLimiting: true,
        admin2fa: false,
        welcomeEmail: true,
        bookingNotifications: true,
    })

    useEffect(() => {
        adminApi.getSettings()
            .then((res) => {
                const s = res.data?.data
                if (!s) return
                if (s.platformName !== undefined) setPlatformName(s.platformName)
                if (s.language !== undefined) setLanguage(s.language)
                if (s.commission !== undefined) setCommission(s.commission)
                if (s.minPrice !== undefined) setMinPrice(s.minPrice)
                if (s.maxPrice !== undefined) setMaxPrice(s.maxPrice)
                setToggles(prev => ({
                    ...prev,
                    ...(s.mandatoryVerification !== undefined && { mandatoryVerification: s.mandatoryVerification }),
                    ...(s.rateLimiting !== undefined && { rateLimiting: s.rateLimiting }),
                    ...(s.admin2fa !== undefined && { admin2fa: s.admin2fa }),
                    ...(s.welcomeEmail !== undefined && { welcomeEmail: s.welcomeEmail }),
                    ...(s.bookingNotifications !== undefined && { bookingNotifications: s.bookingNotifications }),
                }))
            })
            .catch(() => {
              toast.error('Impossible de charger les paramètres');
            })
    }, [])

    const toggle = (key: string) => {
        setToggles(prev => ({ ...prev, [key]: !prev[key] }))
    }

    const handleSave = async () => {
        try {
            await adminApi.updateSettings({
                platformName,
                language,
                commission,
                minPrice,
                maxPrice,
                mandatoryVerification: toggles.mandatoryVerification,
                rateLimiting: toggles.rateLimiting,
                admin2fa: toggles.admin2fa,
                welcomeEmail: toggles.welcomeEmail,
                bookingNotifications: toggles.bookingNotifications,
            })
            toast.success('Paramètres enregistrés ✓')
        } catch {
            toast.error('Erreur lors de la sauvegarde')
        }
    }

    const sections = [
        { id: 'general', label: 'Général', icon: 'tune' },
        { id: 'pricing', label: 'Tarification', icon: 'price_change' },
        { id: 'security', label: 'Sécurité', icon: 'shield' },
        { id: 'notifications', label: 'Notifications', icon: 'notifications' },
    ]

    const ToggleSwitch = ({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) => (
        <button
            onClick={onToggle}
            className={`w-12 h-7 rounded-full relative transition-colors shadow-inner ${enabled ? 'bg-brand-green' : 'bg-slate-300 dark:bg-slate-600'}`}
        >
            <div className={`w-5 h-5 bg-white rounded-full absolute top-1 shadow-md transition-all ${enabled ? 'right-1' : 'left-1'}`}></div>
        </button>
    )

    return (
        <div className="space-y-8 font-sans text-slate-800 dark:text-slate-100">
            <div>
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    <span className="text-brand-green">Configuration</span>
                </h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">Paramètres globaux de la plateforme</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Settings Sidebar */}
                <div className="lg:col-span-1">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm p-2 space-y-1">
                        {sections.map((section) => (
                            <button
                                key={section.id}
                                onClick={() => setActiveSection(section.id)}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold transition-all ${activeSection === section.id
                                        ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600'
                                        : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                            >
                                <span className="material-symbols-outlined text-[20px]">{section.icon}</span>
                                {section.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Settings Content */}
                <div className="lg:col-span-3">
                    {activeSection === 'general' && (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-8 space-y-6">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white border-b border-slate-50 dark:border-slate-800 pb-5">Paramètres Généraux</h3>

                            <div className="space-y-5">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Nom de la plateforme</label>
                                    <input
                                        type="text"
                                        value={platformName}
                                        onChange={(e) => setPlatformName(e.target.value)}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-300 focus:ring-2 focus:ring-blue-50 outline-none transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Langue par défaut</label>
                                    <select
                                        value={language}
                                        onChange={(e) => setLanguage(e.target.value)}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-300 outline-none"
                                    >
                                        <option value="fr">Français</option>
                                        <option value="ar">العربية</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Devise</label>
                                    <input
                                        type="text"
                                        value={`${currency} - Dinar Algérien`}
                                        readOnly
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleSave}
                                className="px-6 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20"
                            >
                                Enregistrer
                            </button>
                        </div>
                    )}

                    {activeSection === 'pricing' && (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-8 space-y-6">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white border-b border-slate-50 dark:border-slate-800 pb-5">Règles de Tarification</h3>

                            <div className="space-y-5">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Commission plateforme (%)</label>
                                    <input
                                        type="number"
                                        value={commission}
                                        onChange={(e) => setCommission(Number(e.target.value))}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-300 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Prix minimum par trajet (DZD)</label>
                                    <input
                                        type="number"
                                        value={minPrice}
                                        onChange={(e) => setMinPrice(Number(e.target.value))}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-300 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Prix maximum par trajet (DZD)</label>
                                    <input
                                        type="number"
                                        value={maxPrice}
                                        onChange={(e) => setMaxPrice(Number(e.target.value))}
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-300 outline-none"
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleSave}
                                className="px-6 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20"
                            >
                                Enregistrer
                            </button>
                        </div>
                    )}

                    {activeSection === 'security' && (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-8 space-y-6">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white border-b border-slate-50 dark:border-slate-800 pb-5">Sécurité</h3>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900 dark:text-white">Vérification obligatoire</p>
                                        <p className="text-xs text-slate-500 mt-1">Les conducteurs doivent être vérifiés avant de publier</p>
                                    </div>
                                    <ToggleSwitch enabled={toggles.mandatoryVerification} onToggle={() => toggle('mandatoryVerification')} />
                                </div>

                                <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900 dark:text-white">Rate Limiting</p>
                                        <p className="text-xs text-slate-500 mt-1">Limiter les requêtes API par utilisateur</p>
                                    </div>
                                    <ToggleSwitch enabled={toggles.rateLimiting} onToggle={() => toggle('rateLimiting')} />
                                </div>

                                <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900 dark:text-white">2FA Administrateurs</p>
                                        <p className="text-xs text-slate-500 mt-1">Double authentification pour les comptes admin</p>
                                    </div>
                                    <ToggleSwitch enabled={toggles.admin2fa} onToggle={() => toggle('admin2fa')} />
                                </div>
                            </div>

                            <button
                                onClick={handleSave}
                                className="px-6 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20"
                            >
                                Enregistrer
                            </button>
                        </div>
                    )}

                    {activeSection === 'notifications' && (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-8 space-y-6">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white border-b border-slate-50 dark:border-slate-800 pb-5">Notifications</h3>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900 dark:text-white">Email de bienvenue</p>
                                        <p className="text-xs text-slate-500 mt-1">Envoyer un email aux nouveaux inscrits</p>
                                    </div>
                                    <ToggleSwitch enabled={toggles.welcomeEmail} onToggle={() => toggle('welcomeEmail')} />
                                </div>

                                <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900 dark:text-white">Notifications réservation</p>
                                        <p className="text-xs text-slate-500 mt-1">Notifier les conducteurs des nouvelles réservations</p>
                                    </div>
                                    <ToggleSwitch enabled={toggles.bookingNotifications} onToggle={() => toggle('bookingNotifications')} />
                                </div>
                            </div>

                            <button
                                onClick={handleSave}
                                className="px-6 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20"
                            >
                                Enregistrer
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default AdminSettings
