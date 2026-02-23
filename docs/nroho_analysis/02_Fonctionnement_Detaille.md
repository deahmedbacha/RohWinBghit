# Partie 2 : Comment Fonctionne Nroho Détaillé (Parcours Utilisateur)

## Le Tunnel d'Inscription et Intégration ("Onboarding")
1.  **Connexion / Création:** Le parcours commence par une saisie stricte du numéro de téléphone au format `+213...`. Un SMS OTP à 6 chiffres est envoyé, avec un délai d'attente pour le renvoi du code (ex: 25s).
2.  **Processus "Know Your Customer" (KYC):**
    *   Le passeport/carte d'identité est requis. Le système de scan automatique exige qualité et lisibilité.
    *   **Visage en Direct :** Une interface sur mesure s'affiche (un ovale superposé à la caméra frontale). Le logiciel exige que le visage soit cadré, de regarder fixement, et une jauge circulaire se remplit (jusqu'à "50% accompli", "100% accompli").
    *   *Note UX :* Il y a une échappatoire ("Passer pour l'instant" / "Skip"), mais l'application affichera par la suite un gros avertissement (bloc jaune-orangé en haut d'écran) rappelant "Vérification Requise" ou signalant le refus des documents de manière persistante sur quasiment chaque vue importante ("Vos documents ont été rejetés").

## Architecture Principale : La Navigation Hybride
Chose très importante, l'application ne fait aucune distinction franche entre une "App Conducteur" et une "App Passager" au niveau de l'exécutable. Les deux vivent dans la même interface via une barre de navigation en bas (`Bottom Tab Bar`).

*   🔍 **L'onglet "Explorer / Chercher" :** Le grand centre de commande. Il sert d'accueil, avec deux sous-onglets :
    *   `Trajets Disponibles` : Là où le passager trouve des offres. Une carte avec parcours `Point A -> Point B` et des Waypoints.
    *   `Demandes` : Là où tout passager ne trouvant pas de voiture écrit : *“Je cherche un départ de Birkadem vers Centre Commercial ce dimanche”*.
    *   *Cas de la Recherche vide ("0 Résultats") :* Quand un passager tape "Sidi Abdelli" vers "Tlemcen", si rien ne sort, le logiciel rebondit avec un bouton vert invitant immédiatement à "Demander ce trajet" (le passager publie sa requête, qui ira dans l'onglet "Demandes", vu par les conducteurs).

*   🚗 **L'onglet "Publier" :** Directement accessible au centre. Permet au conducteur (ou à un passager devenant exceptionnellement conducteur) de proposer son voyage en définissant des arrêts très minutieux via la recherche d'adresses ou P.O.I (ex : Hôpital Z, Aéroport Y).

*   🎫 **L'onglet "Mes Trajets" :** L'agenda. Gère de façon bipartite les "Trajets comme Conducteur" et les "Trajets comme Passager" via de petits onglets.

## Le Profil de Confiance ("Social Proof")
L'écran profil est pensé pour générer de la réassurance dans un contexte où les fraudes et insécurités sont possibles :
*   Image de profil réaliste au centre.
*   **La Statistique Reine :** L'évaluation sous forme d'étoile avec le compte ("4.9 - 150 évaluations").
*   **Historique :** Le compte affiche publiquement deux compteurs :
    *   *Trajets Partagés (Nombre de fois)*
    *   *Distance Partagée (Kilométrage total roulé)*
*   *L'âge* et la *date d'inscription* ("Membre depuis février 2026") sont mentionnés discrètement en bas (ce qui aide à déceler les faux comptes récents).

## La Bourse à Demandes
Le cœur de leur système "Gagnant-Gagnant" réside dans ce bouton : `Proposez un trajet !` situé sous chaque demande de la communauté. Un conducteur voit l'opportunité d'argent immédiat et l'application s'occupe de faire le lien direct entre eux (matchmaking).
