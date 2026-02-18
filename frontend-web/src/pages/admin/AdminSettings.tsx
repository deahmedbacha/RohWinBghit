import { useState } from 'react'

const AdminSettings = () => {
    const [activeSection, setActiveSection] = useState('general')

    const sections = [
        { id: 'general', label: 'Général', icon: 'tune' },
        { id: 'pricing', label: 'Tarification', icon: 'price_change' },
        { id: 'security', label: 'Sécurité', icon: 'shield' },
        { id: 'notifications', label: 'Notifications', icon: 'notifications' },
    ]

    return (
        <div className="space-y-10 font-sans text-slate-800">
            <div>
                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Configuration</h1>
                <p className="text-slate-500 text-sm mt-2 font-medium">Paramètres globaux de la plateforme</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                {/* Settings Sidebar */}
                <div className="lg:col-span-1">
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3 space-y-1">
                        {sections.map((section) => (
                            <button
                                key={section.id}
                                onClick={() => setActiveSection(section.id)}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeSection === section.id
                                        ? 'bg-blue-50 text-blue-600'
                                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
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
                        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-10 space-y-8">
                            <h3 className="text-xl font-bold text-slate-900 border-b border-slate-50 pb-6">Paramètres Généraux</h3>

                            <div className="space-y-6">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Nom de la plateforme</label>
                                    <input type="text" defaultValue="RohWinBghit" className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:border-blue-300 focus:ring-4 focus:ring-blue-50 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Langue par défaut</label>
                                    <select className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:border-blue-300 outline-none">
                                        <option>Français</option>
                                        <option>العربية</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Devise</label>
                                    <select className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:border-blue-300 outline-none">
                                        <option>DZD - Dinar Algérien</option>
                                    </select>
                                </div>
                            </div>

                            <button className="px-8 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20">
                                Enregistrer
                            </button>
                        </div>
                    )}

                    {activeSection === 'pricing' && (
                        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-10 space-y-8">
                            <h3 className="text-xl font-bold text-slate-900 border-b border-slate-50 pb-6">Règles de Tarification</h3>

                            <div className="space-y-6">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Commission plateforme (%)</label>
                                    <input type="number" defaultValue={10} className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:border-blue-300 outline-none" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Prix minimum par trajet (DZD)</label>
                                    <input type="number" defaultValue={200} className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:border-blue-300 outline-none" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Prix maximum par trajet (DZD)</label>
                                    <input type="number" defaultValue={15000} className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:border-blue-300 outline-none" />
                                </div>
                            </div>

                            <button className="px-8 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20">
                                Enregistrer
                            </button>
                        </div>
                    )}

                    {activeSection === 'security' && (
                        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-10 space-y-8">
                            <h3 className="text-xl font-bold text-slate-900 border-b border-slate-50 pb-6">Sécurité</h3>

                            <div className="space-y-6">
                                <div className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900">Vérification obligatoire</p>
                                        <p className="text-xs text-slate-500 mt-1">Les conducteurs doivent être vérifiés avant de publier</p>
                                    </div>
                                    <div className="w-12 h-7 bg-brand-green rounded-full relative cursor-pointer shadow-inner">
                                        <div className="w-5 h-5 bg-white rounded-full absolute top-1 right-1 shadow-md"></div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900">Rate Limiting</p>
                                        <p className="text-xs text-slate-500 mt-1">Limiter les requêtes API par utilisateur</p>
                                    </div>
                                    <div className="w-12 h-7 bg-brand-green rounded-full relative cursor-pointer shadow-inner">
                                        <div className="w-5 h-5 bg-white rounded-full absolute top-1 right-1 shadow-md"></div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900">2FA Administrateurs</p>
                                        <p className="text-xs text-slate-500 mt-1">Double authentification pour les comptes admin</p>
                                    </div>
                                    <div className="w-12 h-7 bg-slate-300 rounded-full relative cursor-pointer shadow-inner">
                                        <div className="w-5 h-5 bg-white rounded-full absolute top-1 left-1 shadow-md"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSection === 'notifications' && (
                        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-10 space-y-8">
                            <h3 className="text-xl font-bold text-slate-900 border-b border-slate-50 pb-6">Notifications</h3>

                            <div className="space-y-6">
                                <div className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900">Email de bienvenue</p>
                                        <p className="text-xs text-slate-500 mt-1">Envoyer un email aux nouveaux inscrits</p>
                                    </div>
                                    <div className="w-12 h-7 bg-brand-green rounded-full relative cursor-pointer shadow-inner">
                                        <div className="w-5 h-5 bg-white rounded-full absolute top-1 right-1 shadow-md"></div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div>
                                        <p className="font-bold text-sm text-slate-900">Notifications réservation</p>
                                        <p className="text-xs text-slate-500 mt-1">Notifier les conducteurs des nouvelles réservations</p>
                                    </div>
                                    <div className="w-12 h-7 bg-brand-green rounded-full relative cursor-pointer shadow-inner">
                                        <div className="w-5 h-5 bg-white rounded-full absolute top-1 right-1 shadow-md"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default AdminSettings
