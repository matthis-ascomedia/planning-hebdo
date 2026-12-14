const SUPABASE_URL = 'https://eubxxvoiudlopkimysaj.supabase.co';
// Identifiant client OAuth Google (public, non secret) : Google Cloud > API et services > Identifiants.
// Vide : le bouton « Google Agenda » explique comment le configurer.
const GOOGLE_CLIENT_ID = '741288364082-gis9o46ntlgr2ucse69ol8lkl5m48ihg.apps.googleusercontent.com';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV1Ynh4dm9pdWRsb3BraW15c2FqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE3ODkwMTksImV4cCI6MjEwNzM2NTAxOX0.LUdqhs06JZ98yE2M5_oifX6is0hyGWwGnU1iWXDkTOE';

// Règles métier pures : voir logic.js (testées dans tests/logic.test.js)
const { DAYS, same, suggestProjects: suggestFrom, projectSuggestions, duplicateRow, typeSuggestions, typeNameError, moveItem,
  LABEL_COLORS, taskLabels, primaryLabel, isMeeting, sortDay, groupDay, labelNameError, parseTime,
  clientKey, doneLast, placeAt, rankPatches, dropIndex, mergeOrder, sortFolders, folderPatches,
  comingMonday, planningMonday, dayDate, weekKey, shiftWeek, weekOffset, continueList, noteSuggestions, lineActions, claudePrompt, parseClaudeReply, reviewSuggestions, planningPreview, lastWeekProjects, periodStart, timeBreakdown, monthlyRank, dueOccurrences, recurrenceLabel,
  extractMeetingLink, eventSlot, suggestProject, importPlan, parkedTasks, waitingProjects, projectTime, hoursSpent, parseOptionalHours, canMarkSpent, spentInput, openTaskGroups, groupChoices, sessionRank, groupStats, canContinue, groupNameError, groupSessions, sessionRow, pendingSessions, groupsToClose, findProject, projectGroups, withoutTaskGroup, budgetStatus, canConsign, consignPatch, consignedTasks, consignedPending, canUnconsign, unconsignPatch, canDeleteProject, projectDeletion, deletionParts, withoutProject, withoutTask, newWeek, carryOver, weekRankPatches, normalizeTask, routeOf, routeParam, buildLabel,
  normalizeUrl, parseYear, clientNameError, clientSuggestions, deleteClientBlocker, clientProjects,
  searchEntities, filterProjects, groupByClient,
  pendingCount, pendingByProject, commentCounts, commentKindPatch, finishedWithPending, parseComment, linksOf,
  initialsOf, clientProjectRows, clientWeek, clientConsigned, clientOverview, clientCards, defaultClientFilter, projectOverview, sasSummary, parkedVisible,
  weekSnapshot, weekPeriods, weekTasks, weekSynthesis, WEEK, dayLabel, dayOrder, zoneSummary } = PlanningLogic;
const REST = `${SUPABASE_URL}/rest/v1`;
const AUTH = `${SUPABASE_URL}/auth/v1`;
const SESSION_KEY = 'planning_session';
const SEEN_KEY = 'planning_changelog_seen';
const SAS_VIEW_KEY = 'planning_sas_view';
const LINKS_KEY = 'planning_show_links';
const PLANNING_MODE_KEY = 'planning_mode';
const DEFAULT_CLIENT = 'Sans client';
const DEFAULT_PROJECT = 'Sans projet';
const TASK_SELECT = '*,projects(id,name,status,clients(id,name))';
const PROJECT_SELECT = '*,clients(id,name)';

// Journal des mises à jour (skill mdui-onboarding-overlays) — une entrée par lot livré.
const CHANGELOG = [
  {
    version: '1.44.0', type: 'mineure', lot: 'Lot 44', date: '2026-12-14',
    items: [
      'Le champ Client filtre ses suggestions à chaque caractère saisi (casse et accents ignorés, mots dans n’importe quel ordre) : « dr la » ne propose plus que Dr Lasserre. Flèches pour parcourir, Entrée pour choisir, Échap pour fermer.',
    ],
  },
  {
    version: '1.43.0', type: 'mineure', lot: 'Lot 43', date: '2026-11-30',
    items: [
      'Dupliquer (⧉) une séance d’un groupe ouvert rattache la copie au même groupe, depuis le planning comme depuis l’Historique. Si le groupe est clos, la copie reste hors groupe.',
    ],
  },
  {
    version: '1.42.0', type: 'mineure', lot: 'Lot 42', date: '2026-11-30',
    items: [
      'Planning : quand le client et le projet saisis ont des groupes ouverts, le formulaire d’ajout propose « Groupe » pour créer directement une séance. Choisir un groupe reprend son nom pour la tâche, modifiable. Fonctionne aussi avec « Temps déjà passé ».',
      'Page projet : une section « Groupes » liste les groupes ouverts, puis les groupes clos (repliés), avec les séances faites, le temps passé et les séances prévues.',
      'Depuis cette section : « Clore », « Rouvrir » (le groupe revient dans le sas) et × pour supprimer un groupe. Ses séances sont conservées avec leur temps passé, simplement détachées.',
    ],
  },
  {
    version: '1.41.0', type: 'mineure', lot: 'Lot 41', date: '2026-11-30',
    items: [
      'Sas d’attente : les groupes ouverts s’affichent en tête du dossier de leur projet, avec le nombre de séances faites, le temps passé et les séances prévues. Un projet garde sa place dans le sas tant qu’il a un groupe ouvert.',
      'Glisse un groupe sur un jour ou sur « Cette semaine » : une nouvelle séance est créée (nom du groupe, heures et étiquettes de la dernière séance). Le groupe reste dans le sas ; « Annuler » retire la séance.',
      '« Clore » retire le groupe du sas quand le travail est fini. Les séances pas encore cochées sont signalées et restent dans le planning. « Annuler » le rouvre.',
      'Archiver un projet clôt aussi ses groupes ouverts.',
      'Si la base n’a pas encore la migration du Lot 40, un message clair indique le script à exécuter au lieu d’une erreur technique.',
    ],
  },
  {
    version: '1.40.0', type: 'mineure', lot: 'Lot 40', date: '2026-11-30',
    items: [
      'Planning : nouveaux « groupes de tâches », pour un travail suivi sur plusieurs séances au fil des jours et des semaines.',
      'Sur une tâche cochée (temps passé) dont le travail n’est pas fini, le bouton « À poursuivre » la range dans un groupe du projet : un nouveau (nommé comme la tâche par défaut), ou un groupe encore ouvert. « Annuler » dans la notification défait l’opération.',
      'Chaque séance porte une pastille au nom de son groupe ; au survol, son rang (1ʳᵉ, 2ᵉ séance…) et le temps cumulé des séances faites. Un clic ouvre la page du projet.',
      'La fenêtre « Modifier la tâche » propose un choix « Groupe » pour rattacher ou détacher une tâche après coup.',
    ],
  },
  {
    version: '1.39.0', type: 'mineure', lot: 'Lot 39', date: '2026-11-30',
    items: [
      'Planning : une case « Temps déjà passé » dans le formulaire d’ajout crée la tâche déjà cochée, pour noter après coup un travail fait.',
      'Cochée, elle fait apparaître le champ « Temps passé (h) », séparé des heures prévues. Laissé vide, ce sont les heures prévues qui comptent dans l’Historique et le budget du projet.',
      'La case est grisée avec « Sas d’attente » ou une répétition, et se décoche après chaque ajout.',
    ],
  },
  {
    version: '1.38.0', type: 'mineure', lot: 'Lot 38', date: '2026-11-23',
    items: [
      'Planning : une zone « Cette semaine » est fixée en bas de l’écran, par-dessus le tableau, pour les tâches prévues sur la semaine sans jour précis. Repliée, elle affiche le nombre de tâches et d’heures ; un clic la déplie.',
      'Pour y ajouter une tâche : choisis « Semaine (sans jour) » dans la liste des jours, à l’ajout, à la modification ou à la duplication. Une tâche récurrente doit garder un jour.',
      'Glisse-déposer : une tâche ou un conteneur client passe d’un jour à la zone et inversement ; une tâche rangée ou un dossier projet du sas peut y être déposé. La zone se déplie toute seule pendant le glissement.',
      '« Nouvelle semaine » propose aussi « Semaine (sans jour) » pour chaque tâche restante, qui y reste par défaut si elle y était déjà.',
    ],
  },
  {
    version: '1.37.0', type: 'mineure', lot: 'Lot 37', date: '2026-11-09',
    items: [
      'Historique : un interrupteur « Par semaine | Par projet » ouvre une vue globale du temps passé, sur 4 semaines, 3 mois (par défaut), 12 mois ou tout l’historique.',
      'Trois graphiques : classement des projets par temps passé, répartition par client (anneau) et évolution semaine après semaine (barres empilées par client). Les six clients les plus travaillés gardent leur couleur partout, les autres sont regroupés en gris.',
      'Survole une barre ou une part pour lire le détail ; « Voir en tableau » donne les mêmes chiffres sous forme de tableaux. Le temps compte les tâches archivées (temps passé, à défaut heures prévues).',
    ],
  },
  {
    version: '1.36.0', type: 'mineure', lot: 'Lot 36', date: '2026-11-09',
    items: [
      'Bloc-notes : à l’ouverture sur la note vide de la semaine en cours, une carte propose les 5 projets sur lesquels tu as passé le plus de temps la semaine dernière, avec leurs heures.',
      '« Insérer dans la note » ajoute une ligne « Client · Projet » par projet coché (tous le sont au départ) ; « Ignorer » la masque pour cette semaine. Elle disparaît aussi dès que tu écris.',
      'La semaine dernière est la dernière semaine close par « Nouvelle Semaine » ; si elle n’a pas encore été close, ce sont les tâches terminées du planning et les tâches consignées. Les projets archivés ne sont pas proposés.',
    ],
  },
  {
    version: '1.35.0', type: 'mineure', lot: 'Lot 35', date: '2026-11-09',
    items: [
      'Planning : un interrupteur « Jours | Synthèse » affiche la semaine en cours en prise de notes, sans notion de jour. Ton choix est mémorisé sur l’appareil.',
      'La synthèse range les tâches par client puis par projet, avec le total d’heures prévues de chaque projet et de chaque client. Les tâches terminées restent visibles, barrées.',
      'Clients et projets sont triés par urgence (étiquette la plus prioritaire de tes réglages, « Urgent » d’abord), puis par ordre alphabétique.',
      'Les commentaires sont lus sous chaque tâche : les points à traiter ressortent en ambre, les notes et les commentaires traités restent plus discrets. Le sas d’attente est dans une section à part, en bas.',
    ],
  },
  {
    version: '1.34.0', type: 'mineure', lot: 'Lot 34', date: '2026-11-02',
    items: [
      'Suggestions de tâches : la liste est alignée en colonnes (Tâche, Projet, Heures, Jour, Statut) sous des en-têtes, pour comparer les lignes d’un coup d’œil.',
      'Nouveau bouton « Voir le planning » : un panneau en lecture seule affiche Lundi → Vendredi avec les tâches et le total d’heures de chaque jour.',
      'Les suggestions retenues avec un jour apparaissent en couleur dans ce panneau (vert : nouvelle tâche, bleu : tâche du sas) et les totaux se mettent à jour quand tu coches, changes de jour ou d’heures.',
    ],
  },
  {
    version: '1.33.0', type: 'mineure', lot: 'Lot 33', date: '2026-11-02',
    items: [
      '« Nouvelle semaine » ne ramène plus les tâches non terminées sur Lundi : après « Archiver et continuer », un nouvel écran te laisse choisir un jour pour chacune.',
      'Chaque tâche est proposée sur son jour actuel ; choisis « Sas d’attente » pour la ranger dans le sas. Rien n’est archivé tant que tu n’as pas validé cet écran.',
      'Les occurrences de tâches récurrentes hebdomadaires non terminées restent sur leur jour, sans passer par l’écran. Les occurrences mensuelles y apparaissent comme les autres tâches.',
    ],
  },
  {
    version: '1.32.0', type: 'mineure', lot: 'Lot 32', date: '2026-10-29',
    items: [
      'Sas d’attente, vue Clients : une seule carte par client (logo, nom, résumé des projets et tâches rangées, lien vers la fiche) avec ses projets l’un sous l’autre.',
      'Sas plus lisible : titre et compteur sur une ligne, recherche et « + Projet » côte à côte ; le formulaire de création ne s’ouvre qu’au clic sur « + Projet ».',
      'Tâches rangées allégées (sans cadre, poignée de glisser-déposer, heures discrètes) : trois visibles, puis « + n autres ». Les liens rapides restent sur la carte.',
    ],
  },
  {
    version: '1.31.0', type: 'mineure', lot: 'Lot 31', date: '2026-10-29',
    items: [
      'Page projet dédiée : un clic sur un projet (planning, sas, archives, fiche client, recherche) ouvre sa page avec en-tête, liens rapides, quatre indicateurs et ses tâches.',
      'Tâches regroupées en À faire, Terminées et Historique (avec « Afficher les autres »), commentaires visibles et à traiter sous chaque tâche.',
      'Indicateurs : tâches à faire / terminées, temps planifié, temps passé sur l’estimé (barre) et reste sur l’estimé, qui passe en ambre « +X h » au-delà.',
      'La fenêtre du projet devient « Modifier le projet » (identité, estimation et devis, accès rapide) avec un bouton « Voir la fiche projet ».',
      'Carte du sas : bouton Ouvrir, liens rapides, tâches rangées et heures. Archives : type, année, temps passé sur estimé et bouton Ouvrir.',
    ],
  },
  {
    version: '1.30.0', type: 'mineure', lot: 'Lot 30', date: '2026-10-29',
    items: [
      'Liste des clients : recherche par nom ou site, filtre Actifs / Inactifs / Tous (Actifs par défaut) et tri par nom, dépassés d’abord, temps passé, charge de la semaine ou date de création (récents d’abord).',
      'Chaque carte client affiche ses projets en cours, ses tâches de la semaine, le temps passé sur l’estimé avec une barre (ambre au-delà de l’estimé) et une pastille « dépassé ».',
      'Un client sans projet en cours est atténué et indique l’année de son dernier projet terminé.',
    ],
  },
  {
    version: '1.29.0', type: 'mineure', lot: 'Lot 29', date: '2026-10-29',
    items: [
      'Fiche client refondue : logo, nom, site web et ancienneté en en-tête ; le formulaire passe derrière « Modifier la fiche ».',
      'Quatre indicateurs : projets en cours, temps passé sur l’estimé, projets dont l’estimé est dépassé, charge de la semaine.',
      'Projets du client : filtre En cours / Terminés / Tous, temps passé et estimé avec barre (ambre au-delà de l’estimé), devis et liens rapides, Ouvrir / Rouvrir. Les projets dépassés passent en premier.',
      'Colonne de droite : tâches du client cette semaine (à cocher comme dans le planning) et dernières tâches consignées.',
      'Les initiales des clients sans logo reprennent la première lettre de deux mots (« Maison Lumen » → ML).',
    ],
  },
  {
    version: '1.28.1', type: 'patch', lot: 'Lot 28', date: '2026-10-21',
    items: [
      'Copier pour Claude : si la copie automatique est refusée, le texte s’affiche à part, déjà sélectionné ; la zone « Réponse de Claude » reste libre.',
      'Copier pour Claude : la réponse se relit correctement même après un rechargement de la page.',
      'Suggestions : les liens collés dans la note ne deviennent plus des tâches, et « 2 hôtels » n’est plus lu comme une durée.',
    ],
  },
  {
    version: '1.28.0', type: 'mineure', lot: 'Lot 28', date: '2026-10-21',
    items: [
      'Bloc-notes : bouton « Copier pour Claude ». La note, tes projets et tes tâches sont copiés avec les consignes, à coller dans ta conversation Claude (abonnement, sans coût supplémentaire).',
      'La réponse de Claude, recollée dans la fenêtre, s’affiche dans les suggestions habituelles : tu valides chaque tâche avant de l’ajouter.',
      'Le lien de ta conversation Claude dédiée se modifie dans la fenêtre et reste mémorisé sur l’appareil.',
    ],
  },
  {
    version: '1.27.0', type: 'mineure', lot: 'Lot 27', date: '2026-10-20',
    items: [
      'Planning : une tâche cochée passe sous les tâches à faire de son conteneur ; un conteneur entièrement coché passe en bas de la journée.',
      'Décocher une tâche la remet à sa place ; toutes les tâches restent déplaçables par glisser-déposer.',
    ],
  },
  {
    version: '1.26.0', type: 'mineure', lot: 'Lot 26', date: '2026-10-21',
    items: [
      'Bloc-notes : bouton « Suggérer des tâches ». L’application lit la note et propose, projet par projet, les tâches à créer dans le sas et celles du sas à planifier.',
      'Analyse faite dans le navigateur, sans service externe ni coût : une ligne cite le client et/ou le projet (« Acme · Refonte site : maquettes, devis jeudi 2h ») ; virgules, jour et durée sont reconnus. Un projet seul sur une ligne vaut pour les lignes suivantes.',
      'Chaque suggestion se valide : case à cocher, nom, projet, heures et destination (sas ou jour) modifiables. Rien n’est créé sans « Appliquer ».',
    ],
  },
  {
    version: '1.25.0', type: 'mineure', lot: 'Lot 25', date: '2026-10-20',
    items: [
      'Bloc-notes de la semaine : une pastille sur le bord gauche déplie un volet pour noter les projets prévus avant de les placer dans le planning.',
      'Enregistrement automatique pendant la saisie (gardé sur l’appareil en cas de coupure réseau) ; une note par semaine, ‹ › pour consulter les autres.',
      'Entrée prolonge une liste à puces ou numérotée ; « Reprendre la semaine précédente » recopie la note d’avant dans une note vide.',
    ],
  },
  {
    version: '1.24.1', type: 'patch', lot: 'Lot 24', date: '2026-10-20',
    items: [
      'Commentaires d’une carte : le texte garde toute la largeur, les boutons « → note » et × apparaissent par-dessus au survol.',
      'Historique et détail d’un projet : les heures prévues sont suivies du temps passé quand il diffère.',
      'Les prochaines semaines closes comptent le temps passé des tâches terminées (heures prévues à défaut) dans leur total et le temps par client.',
      'Archives : les boutons « Rétablir » et « Supprimer » restent alignés à droite des tâches consignées.',
      '« Nouvelle Semaine » : messages accordés au nombre de tâches, tâches consignées mentionnées aussi quand des commentaires restent à traiter.',
    ],
  },
  {
    version: '1.24.0', type: 'mineure', lot: 'Lot 24', date: '2026-10-19',
    items: [
      'Archives : un bouton « Supprimer » sur chaque projet archivé et chaque tâche consignée, avec une confirmation qui détaille ce qui part.',
      'Supprimer un projet supprime aussi ses tâches (actives et archivées), leurs commentaires, ses liens et ses récurrences. Irréversible.',
      'Les semaines closes gardent leurs chiffres ; les tâches supprimées disparaissent seulement de leur détail.',
    ],
  },
  {
    version: '1.23.0', type: 'mineure', lot: 'Lot 23', date: '2026-10-19',
    items: [
      'Bouton « Consigner » sur une tâche terminée : saisis le temps réellement passé (pré-rempli avec les heures prévues), la tâche quitte le planning tout de suite pour les archives.',
      'Archives : nouvelle section « Tâches consignées » (prévu / passé, date, semaine) avec « Rétablir » tant que la semaine n’est pas close ; « Annuler » est aussi proposé juste après.',
      '« Nouvelle Semaine » compte les tâches consignées depuis la dernière clôture dans la semaine enregistrée (historique, temps par client).',
    ],
  },
  {
    version: '1.22.0', type: 'mineure', lot: 'Lot 22', date: '2026-10-19',
    items: [
      'Temps estimé d’un projet : à renseigner (facultatif) à sa création, dans le sas ou à l’ajout d’une tâche d’un nouveau projet, et modifiable dans son détail.',
      'Temps effectif : un champ « Temps passé » (facultatif) dans la modale de modification d’une tâche. Sans valeur, ses heures prévues comptent, comme avant.',
      'Sas d’attente : chaque projet affiche « effectif / estimé » avec une barre d’avancement, en ambre quand l’estimé est dépassé.',
      'Détail d’un projet : quatre chiffres (tâches, planifié, estimé, effectif).',
    ],
  },
  {
    version: '1.21.0', type: 'mineure', lot: 'Lot 21', date: '2026-10-19',
    items: [
      'Historique : un bouton en face de chaque tâche d’une semaine close la duplique dans le sas d’attente de la semaine active.',
      'La copie reprend le projet, le nom, les heures, les étiquettes et la réunion ; ni commentaires, ni récurrence. Un projet archivé est rouvert.',
    ],
  },
  {
    version: '1.20.0', type: 'mineure', lot: 'Lot 20', date: '2026-10-19',
    items: [
      'Commentaires : par défaut, ce qu’on écrit sur une carte est une simple note (sans case à cocher, jamais comptée comme non traitée).',
      'Le bouton « À traiter » à côté du champ crée au contraire un point à cocher, comme avant.',
      'Au survol d’un commentaire, « → note » / « → à traiter » change sa nature. Les commentaires existants restent « à traiter ».',
    ],
  },
  {
    version: '1.19.1', type: 'patch', lot: 'Lot 19', date: '2026-10-16',
    items: ['Import Google Agenda : une réunion par ligne sur écran large (horaire, projet et statut alignés).'],
  },
  {
    version: '1.19.0', type: 'mineure', lot: 'Lot 19', date: '2026-10-16',
    items: [
      'Bouton « Google Agenda » : importe les réunions visio de la semaine (Meet, Zoom, Teams, Webex) comme tâches « Réunion ».',
      'Projet proposé d’après les participants ou le titre ; une réunion déjà saisie au même créneau est complétée avec son lien.',
      'Un événement déjà importé n’est jamais recréé.',
    ],
  },
  {
    version: '1.18.0', type: 'mineure', lot: 'Lot 18', date: '2026-10-16',
    items: [
      'Glisser-déposer : réorganise les conteneurs client d’une journée (un trait indique l’endroit du dépôt).',
      'Glisser un conteneur sur un autre jour y déplace toutes ses tâches, à l’endroit choisi.',
      'Sas d’attente (vue Projets) : les dossiers se réordonnent par glisser-déposer.',
    ],
  },
  {
    version: '1.17.0', type: 'mineure', lot: 'Lot 17', date: '2026-10-16',
    items: [
      'Cartes : le client et le projet passent au-dessus du titre de la tâche.',
      'Les tâches d’un même client sur une journée sont rangées dans un conteneur commun.',
      'Sas d’attente : client (et type) au-dessus du nom du projet, avec le logo du client.',
    ],
  },
  {
    version: '1.16.0', type: 'mineure', lot: 'Lot 16', date: '2026-10-16',
    items: [
      'Dupliquer une tâche (icône ⧉ au survol de la carte) vers un jour de la semaine ou le sas d’attente.',
      'La copie reprend le projet, le nom, les heures, les étiquettes et la réunion ; ni commentaires, ni récurrence.',
    ],
  },
  {
    version: '1.15.1', type: 'patch', lot: 'Lot 15', date: '2026-10-16',
    items: ['Mobile : les cinq onglets (dont Réglages) tiennent sur la largeur de l’écran.'],
  },
  {
    version: '1.15.0', type: 'mineure', lot: 'Lot 15', date: '2026-10-16',
    items: [
      'Tâches récurrentes : chaque semaine, ou chaque mois (1ᵉʳ, 2ᵉ, 3ᵉ, 4ᵉ ou dernier jour donné du mois).',
      '« Nouvelle Semaine » crée les occurrences de la semaine qui commence, sans doublon ; une occurrence non faite reste sur son jour.',
      'Modifier une occurrence peut s’appliquer aux suivantes ; « Aucune » arrête la répétition. Liste des séries dans Réglages.',
    ],
  },
  {
    version: '1.14.0', type: 'mineure', lot: 'Lot 14', date: '2026-10-16',
    items: [
      'Étiquettes de tâche administrables dans Réglages (nom, teinte, ordre) : Urgent, En attente client, Réunion.',
      'Les cartes prennent la teinte de leur étiquette la plus prioritaire.',
      'Réunions : heure bien visible, bouton « Rejoindre » vers le salon de visio, tri par heure en haut du jour.',
    ],
  },
  {
    version: '1.13.0', type: 'mineure', lot: 'Lot 13', date: '2026-10-16',
    items: [
      'Nouvel onglet Réglages : types de projet par défaut (ajout, renommage, ordre, suppression).',
      'Chaque projet peut recevoir un type : les types par défaut sont proposés avant les types personnalisés.',
      'Le type s’affiche dans le sas, la fiche client et la recherche rapide.',
    ],
  },
  {
    version: '1.12.0', type: 'mineure', lot: 'Lot 12', date: '2026-10-16',
    items: [
      'Le × d’une carte du planning la renvoie dans le sas (avec « Annuler ») ; la suppression définitive se fait depuis le sas ou la modale d’édition.',
      'Archiver un projet demande désormais une confirmation.',
      'Confirmations harmonisées dans une fenêtre aux couleurs de l’application.',
      'Saisie d’une tâche : les projets du client choisi sont proposés en premier (en cours, puis terminés).',
    ],
  },
  {
    version: '1.11.1', type: 'patch', lot: 'Lot 11', date: '2026-10-12',
    items: [
      'Cartes du planning : titre sur toute la largeur (actions ✎ / × en surimpression au survol).',
      'Mobile : en-tête et onglets sans débordement (la page n’est plus dézoomée).',
      'Corrections visuelles : champ « Nouveau client », boutons de la fenêtre « Nouvelle Semaine », ordre du tutoriel.',
    ],
  },
  {
    version: '1.11.0', type: 'mineure', lot: 'Lot 11', date: '2026-10-12',
    items: [
      'Nouvel onglet Historique : une fiche par semaine close (tâches terminées, reportées, temps par client).',
      '« Nouvelle Semaine » enregistre la semaine dès qu’au moins une tâche terminée est archivée.',
      'Les semaines déjà archivées sont reprises dans l’historique (reports non connus pour celles-ci).',
    ],
  },
  {
    version: '1.10.0', type: 'mineure', lot: 'Lot 10', date: '2026-10-12',
    items: [
      'Commentaires sur chaque carte : saisie directe, à cocher une fois traités, compteur des non traités.',
      'Liens du projet (devis compris) affichés sur les cartes ; bouton « Liens » pour les masquer.',
      '« Nouvelle Semaine » prévient quand des tâches terminées ont des commentaires non traités.',
    ],
  },
  {
    version: '1.9.0', type: 'mineure', lot: 'Lot 9', date: '2026-10-12',
    items: [
      'Sas d’attente : recherche rapide d’un client ou d’un projet, avec accès direct à sa fiche.',
      'Sas d’attente : affichage par projet ou regroupé par client (choix mémorisé).',
    ],
  },
  {
    version: '1.8.0', type: 'mineure', lot: 'Lot 8', date: '2026-10-12',
    items: [
      'Nouvel onglet Clients : fiche avec logo, site web et projets attachés.',
      'Projets : année de la prestation, devis (lien) et liens d’accès rapide avec libellé.',
    ],
  },
  {
    version: '1.7.0', type: 'mineure', lot: 'Lot 7', date: '2026-10-12',
    items: [
      'Nouvelle organisation : planning et ajout de tâche à gauche (2/3), sas d’attente à droite (1/3).',
      'Barre d’onglets pour naviguer entre le planning et les archives.',
      'Icône d’onglet personnalisée.',
      'Numéro de version et identifiant de commit affichés en bas de page.',
    ],
  },
  {
    version: '1.6.0', type: 'majeure', lot: 'Lot 5', date: '2026-10-12', tour: 'onboarding-v1',
    items: [
      'Tutoriel pas-à-pas au premier lancement : ajout de tâche, planning, sas d’attente, archives.',
      'Le tutoriel peut être rejoué depuis ce journal.',
    ],
  },
  {
    version: '1.5.0', type: 'mineure', lot: 'Lot 4', date: '2026-10-12',
    items: [
      '« Nouvelle Semaine » archive les tâches terminées au lieu de les supprimer.',
      'Détail d’un projet : temps prévu, temps passé total et historique des tâches terminées.',
    ],
  },
  {
    version: '1.4.0', type: 'mineure', lot: 'Lot 3', date: '2026-10-12',
    items: [
      'Glisser un projet du sas sur un jour : ses tâches rangées y sont planifiées.',
      'Clic sur un projet du sas : détail des tâches, temps total, renommage.',
      'Tâche ajoutée dans le sas : une modale propose le projet de rangement ou la création d’un nouveau projet.',
    ],
  },
  {
    version: '1.3.0', type: 'mineure', lot: 'Lot 2', date: '2026-10-12',
    items: [
      'Glisser une tâche du planning vers le sas d’attente : elle est rangée dans le dossier de son projet.',
      'Depuis le sas, glisser une tâche sur un jour pour la replanifier.',
      'Page Archives : projets terminés, avec possibilité de les rouvrir.',
    ],
  },
  {
    version: '1.2.0', type: 'majeure', lot: 'Lot 1', date: '2026-10-12',
    items: [
      'Édition d’une tâche après sa création (client, projet, nom, heures, jour).',
      'Chaque tâche est rattachée à un projet, lui-même rattaché à un client.',
      'Sas d’attente : projets en cours sans aucune tâche cette semaine.',
    ],
  },
  { version: '1.1.0', type: 'mineure', lot: 'Lot 0', items: ['Import de tâches depuis un fichier JSON.'] },
  { version: '1.0.0', type: 'majeure', lot: 'Lot 0', items: ['Planning hebdomadaire avec glisser-déposer.'] },
];

let tasks = []; // tâches actives (planning + sas)
let history = []; // tâches terminées puis archivées par « Nouvelle Semaine » (temps passé)
let projects = [];
let clients = [];
let links = []; // liens d'accès rapide des projets (project_links)
let comments = []; // commentaires des tâches (task_comments), archivées comprises
let weeks = []; // semaines closes par « Nouvelle Semaine » (instantanés)
let projectTypes = []; // types de projet par défaut (Réglages), ordonnés par position
let labels = []; // étiquettes de tâche (Réglages), ordonnées par position = priorité visuelle
let recurrences = []; // séries de tâches récurrentes (règle + modèle)
let notes = []; // bloc-notes : une note par semaine (week_notes, Lot 25)
let taskGroups = []; // groupes de tâches (Lot 40) : un travail suivi sur plusieurs séances
const openWeeks = new Set(); // fiches de semaine dépliées dans l'historique
const openComments = new Set(); // cartes dont la liste de commentaires est dépliée
const todoDrafts = new Set(); // cartes dont le prochain commentaire est « à traiter » (par défaut : une note)
let showLinks = true;
try { showLinks = localStorage.getItem(LINKS_KEY) !== 'off'; } catch { /* stockage indisponible */ }
let session = null;

// ---------- Authentification (Supabase Auth, RLS) ----------
function loadSession() {
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { session = null; }
}

function saveSession(data) {
  session = data && {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
  };
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch { /* stockage indisponible : la session reste en mémoire */ }
}

async function authRequest(grant, body) {
  const res = await fetch(`${AUTH}/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_code === 'invalid_credentials' || data.msg === 'Invalid login credentials' || data.error_description === 'Invalid login credentials'
    ? 'Email ou mot de passe incorrect.'
    : data.error_description || data.msg || `Authentification refusée (${res.status})`);
  return data;
}

async function refreshSession() {
  if (!session?.refresh_token) throw new Error('Session expirée');
  saveSession(await authRequest('refresh_token', { refresh_token: session.refresh_token }));
}

// ---------- Supabase (REST) ----------
function headers(extra) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${session?.access_token || SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

// `keepalive` : la requête aboutit même si la page se ferme (enregistrement du bloc-notes).
async function api(table, query = '', { method = 'GET', body, prefer, keepalive = false } = {}, retried = false) {
  const res = await fetch(`${REST}/${table}${query}`, {
    method,
    headers: headers(prefer ? { Prefer: prefer } : undefined),
    body: body ? JSON.stringify(body) : undefined,
    keepalive,
  });
  if (res.status === 401 && session && !retried) {
    try { await refreshSession(); } catch { setAuthed(false); throw new Error('Session expirée, reconnecte-toi.'); }
    return api(table, query, { method, body, prefer, keepalive }, true);
  }
  if (!res.ok) throw new Error(`Supabase ${res.status} : ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

const db = {
  list: () => api('tasks', `?select=${TASK_SELECT}&archived_at=is.null&order=created_at.asc`),
  listHistory: () => api('tasks', '?select=*&archived_at=not.is.null&order=archived_at.desc'),
  insert: (rows) => api('tasks', `?select=${TASK_SELECT}`, { method: 'POST', body: rows, prefer: 'return=representation' }),
  update: (id, patch) => api('tasks', `?id=eq.${id}`, { method: 'PATCH', body: patch }),
  updateFull: async (id, patch) => (await api('tasks', `?id=eq.${id}&select=${TASK_SELECT}`, { method: 'PATCH', body: patch, prefer: 'return=representation' }))[0],
  remove: (id) => api('tasks', `?id=eq.${id}`, { method: 'DELETE' }),
  listProjects: () => api('projects', `?select=${PROJECT_SELECT}&order=created_at.asc`),
  listClients: () => api('clients', '?select=*&order=name.asc'),
  listLinks: () => api('project_links', '?select=*&order=created_at.asc'),
  listComments: () => api('task_comments', '?select=*&order=created_at.asc'),
  listWeeks: () => api('weeks', '?select=*&order=closed_at.desc'),
  listTypes: () => api('project_types', '?select=*&order=position.asc'),
  listLabels: () => api('labels', '?select=*&order=position.asc'),
  listRecurrences: () => api('recurrences', '?select=*&order=created_at.asc'),
  listNotes: () => api('week_notes', '?select=*&order=week_start.desc'),
  listTaskGroups: () => api('task_groups', '?select=*&order=created_at.asc'),
  saveNote: (row, opts) => api('week_notes', '?on_conflict=week_start', { method: 'POST', body: row, prefer: 'resolution=merge-duplicates,return=representation', ...opts }),
};

// Retrouve (ou crée) le client puis le projet correspondant.
// `hours` : temps estimé du projet, appliqué seulement s'il est créé ici (Lot 22).
async function ensureProject(clientName, projectName, hours = null) {
  const cName = clientName.trim() || DEFAULT_CLIENT;
  const pName = projectName.trim() || DEFAULT_PROJECT;
  const found = projects.find((p) => same(p.name, pName) && same(p.clients.name, cName));
  if (found) return found;
  let client = clients.find((c) => same(c.name, cName));
  if (!client) {
    [client] = await api('clients', '', { method: 'POST', body: { name: cName }, prefer: 'return=representation' });
    clients.push(client);
  }
  const [project] = await api('projects', `?select=${PROJECT_SELECT}`, {
    method: 'POST', body: { client_id: client.id, name: pName, ...(hours != null ? { estimated_hours: hours } : {}) }, prefer: 'return=representation',
  });
  projects.push(project);
  return project;
}

const taskClient = (t) => t.projects?.clients?.name ?? t.client_name ?? '';
const taskProject = (t) => t.projects?.name ?? t.project_name ?? '';

// ---------- Utilitaires ----------
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtH = (n) => `${Number((+n || 0).toFixed(2))} h`;

function showError(msg) {
  const el = $('#error');
  el.textContent = msg;
  el.classList.toggle('hidden', !msg);
}

let toastTimer;
// `action` : { label, run } — bouton dans le toast (ex. « Annuler »), qui le referme.
function toast(msg, type = 'success', action = null) {
  const el = $('#toast');
  const hide = () => el.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
  el.textContent = msg;
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shrink-0 underline underline-offset-2 text-slate-200 hover:text-white';
    btn.textContent = action.label;
    btn.addEventListener('click', () => { hide(); action.run(); });
    el.append(btn);
  }
  el.classList.toggle('bg-slate-900', type !== 'error');
  el.classList.toggle('bg-red-600', type === 'error');
  el.classList.toggle('pointer-events-none', !action);
  el.classList.remove('opacity-0', 'translate-y-4');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, type === 'error' || action ? 6000 : 3500);
}

// Confirmation dans une modale de l'application ; résout true si l'utilisateur confirme.
const confirmDialog = $('#confirm-dialog');
function askConfirm({ title, message = '', confirmLabel = 'Confirmer', danger = false }) {
  $('#confirm-title').textContent = title;
  $('#confirm-message').textContent = message;
  const ok = $('#confirm-ok');
  ok.textContent = confirmLabel;
  ok.classList.toggle('bg-red-600', danger);
  ok.classList.toggle('hover:bg-red-700', danger);
  ok.classList.toggle('bg-slate-900', !danger);
  ok.classList.toggle('hover:bg-slate-700', !danger);
  confirmDialog.returnValue = '';
  confirmDialog.showModal();
  ok.focus();
  return new Promise((resolve) => {
    confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'ok'), { once: true });
  });
}
confirmDialog.addEventListener('click', (e) => { if (e.target === confirmDialog) confirmDialog.close(); });

function setAuthed(ok) {
  $('#login').classList.toggle('hidden', ok);
  $('#app').classList.toggle('hidden', !ok);
}

async function run(action, rollback) {
  try {
    showError('');
    await action();
  } catch (e) {
    console.error(e);
    if (rollback) rollback();
    showError(e.message);
    render();
  }
}

// ---------- Rendu ----------
// Teintes de la palette des étiquettes (classes Tailwind complètes : générées par le CDN à l'affichage).
const TINTS = {
  rouge: { name: 'Rouge', chip: 'bg-red-100 text-red-800', card: 'bg-red-50', edge: 'border-l-red-500', dot: 'bg-red-500', text: 'text-red-700', on: 'peer-checked:bg-red-100 peer-checked:text-red-800' },
  orange: { name: 'Orange', chip: 'bg-orange-100 text-orange-800', card: 'bg-orange-50', edge: 'border-l-orange-500', dot: 'bg-orange-500', text: 'text-orange-700', on: 'peer-checked:bg-orange-100 peer-checked:text-orange-800' },
  jaune: { name: 'Jaune', chip: 'bg-yellow-100 text-yellow-800', card: 'bg-yellow-50', edge: 'border-l-yellow-400', dot: 'bg-yellow-400', text: 'text-yellow-700', on: 'peer-checked:bg-yellow-100 peer-checked:text-yellow-800' },
  vert: { name: 'Vert', chip: 'bg-emerald-100 text-emerald-800', card: 'bg-emerald-50', edge: 'border-l-emerald-500', dot: 'bg-emerald-500', text: 'text-emerald-700', on: 'peer-checked:bg-emerald-100 peer-checked:text-emerald-800' },
  bleu: { name: 'Bleu', chip: 'bg-blue-100 text-blue-800', card: 'bg-blue-50', edge: 'border-l-blue-500', dot: 'bg-blue-500', text: 'text-blue-700', on: 'peer-checked:bg-blue-100 peer-checked:text-blue-800' },
  violet: { name: 'Violet', chip: 'bg-violet-100 text-violet-800', card: 'bg-violet-50', edge: 'border-l-violet-500', dot: 'bg-violet-500', text: 'text-violet-700', on: 'peer-checked:bg-violet-100 peer-checked:text-violet-800' },
  rose: { name: 'Rose', chip: 'bg-pink-100 text-pink-800', card: 'bg-pink-50', edge: 'border-l-pink-500', dot: 'bg-pink-500', text: 'text-pink-700', on: 'peer-checked:bg-pink-100 peer-checked:text-pink-800' },
  gris: { name: 'Gris', chip: 'bg-slate-200 text-slate-700', card: 'bg-slate-100', edge: 'border-l-slate-500', dot: 'bg-slate-500', text: 'text-slate-700', on: 'peer-checked:bg-slate-200 peer-checked:text-slate-800' },
};
const tint = (l) => TINTS[l?.color] || TINTS.gris;

// Pastilles des étiquettes d'une tâche (planning, sas, détail projet, historique).
const labelChipsHTML = (t) => taskLabels(t, labels).map((l) => `
  <span class="inline-flex items-center max-w-full truncate text-[11px] font-medium rounded px-1.5 py-0.5 ${tint(l).chip}">${esc(l.name)}</span>`).join('');

// ---- Tâches récurrentes ----
const activeSeriesOf = (t) => (t.recurrence_id ? recurrences.find((x) => x.id === t.recurrence_id && x.active) : null) ?? null;

function recurrenceBadgeHTML(t) {
  const series = activeSeriesOf(t);
  if (!series) return '';
  const label = recurrenceLabel(series);
  return `<span class="inline-flex items-center text-[11px] font-medium text-slate-500 bg-white/70 border border-slate-200 rounded px-1.5 py-0.5"
    title="${esc(label)}" aria-label="Tâche récurrente : ${esc(label)}" data-lot="Lot 15">↻</span>`;
}

// ---- Groupes de tâches (Lot 40) ----
// Pictogramme « pile » : un groupe réunit plusieurs séances (↻ est déjà pris par les tâches récurrentes).
const STACK_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true" class="w-3 h-3 shrink-0" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2 14 5 8 8 2 5z"/><path d="m2 8 6 3 6-3"/><path d="m2 11 6 3 6-3"/></svg>';
const taskGroupOf = (t) => (t.task_group_id ? taskGroups.find((g) => g.id === t.task_group_id) : null);

// Appel Supabase touchant aux groupes : une base sans la migration du Lot 40 donne un message clair (pas le JSON brut).
async function groupCall(fn) {
  try {
    return await fn();
  } catch (ex) {
    if (/task_group/.test(ex.message) && /PGRST20[45]|schema cache/.test(ex.message)) {
      throw new Error('Groupes de tâches pas encore installés : exécute supabase/lot-40-groupes.sql dans Supabase (SQL Editor), puis recharge la page.');
    }
    throw ex;
  }
}

// Pastille d'une séance : nom du groupe ; au survol, son rang et le temps cumulé du groupe. Clic : page du projet.
function taskGroupBadgeHTML(t) {
  const g = taskGroupOf(t);
  if (!g) return '';
  const rank = sessionRank(t.id, g.id, tasks, history);
  const s = groupStats(g.id, tasks, history);
  const tip = `Groupe « ${g.name} »${g.closed_at ? ' (clos)' : ''} : ${rank === 1 ? '1ʳᵉ' : `${rank}ᵉ`} séance · ${fmtH(s.hours)} cumulées`;
  return `<a href="#projets/${g.project_id}" draggable="false" title="${esc(tip)}" aria-label="${esc(tip)}" data-lot="Lot 40"
    class="inline-flex max-w-full items-center gap-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 hover:bg-indigo-100 transition">
    ${STACK_ICON}<span class="truncate">${esc(g.name)}</span></a>`;
}

// Champs « Répétition » : rang du mois visible en mensuel, prérempli d'après le jour choisi.
function syncRecurrenceFields(form, { prefill = false } = {}) {
  const monthly = form.recurrence.value === 'monthly';
  const day = form.day_of_week.value;
  form.monthly_rank.classList.toggle('hidden', !monthly);
  const dayText = form.querySelector('[data-rank-day]');
  dayText.classList.toggle('hidden', !monthly);
  dayText.textContent = DAYS.includes(day) ? `${day.toLowerCase()} du mois` : 'jour du mois';
  if (monthly && prefill && DAYS.includes(day)) {
    const rank = monthlyRank(dayDate(planningMonday(new Date()), day));
    form.monthly_rank.value = String(Math.min(rank, 5));
  }
}

document.addEventListener('change', (e) => {
  const form = e.target.form;
  if (!form?.querySelector?.('[data-recurrence-fields]')) return;
  if (e.target.name === 'recurrence' || e.target.name === 'day_of_week') syncRecurrenceFields(form, { prefill: true });
});

// ---- Lot 39 : case « Temps déjà passé » du formulaire d'ajout ----
// Grisée (et décochée) dans le sas ou avec une répétition ; cochée, elle fait apparaître le champ « Temps passé ».
function syncSpentFields(form) {
  const box = form.already_spent;
  if (!box) return;
  box.disabled = !canMarkSpent(form.day_of_week.value, form.recurrence.value);
  if (box.disabled) box.checked = false;
  form.actual_hours.classList.toggle('hidden', !box.checked);
  form.querySelector('[data-spent-hint]').classList.toggle('hidden', !box.checked);
}

document.addEventListener('change', (e) => {
  const form = e.target.form;
  if (!form?.querySelector?.('[data-spent-fields]')) return;
  if (['already_spent', 'recurrence', 'day_of_week'].includes(e.target.name)) {
    syncSpentFields(form);
    if (e.target.name === 'already_spent' && e.target.checked) form.actual_hours.focus();
  }
});

// Règle saisie dans un formulaire ; null si « Aucune ». Une tâche récurrente doit avoir un jour.
function recurrenceInput(form) {
  const frequency = form.recurrence.value;
  if (!frequency) return null;
  if (!DAYS.includes(form.day_of_week.value)) throw new Error('Une tâche récurrente doit être planifiée sur un jour de la semaine (ni dans le sas, ni « Cette semaine »).');
  return { frequency, monthly_rank: frequency === 'monthly' ? Number(form.monthly_rank.value) : null, day_of_week: form.day_of_week.value };
}

async function createSeries(rule, template) {
  const [series] = await api('recurrences', '', { method: 'POST', body: { ...rule, ...template, active: true }, prefer: 'return=representation' });
  recurrences.push(series);
  return series;
}

// Ligne d'occurrence à créer pour une série (noms client / projet repris du projet actuel).
function occurrenceRow(series) {
  const project = projects.find((p) => p.id === series.project_id);
  if (!project) return null;
  return {
    project_id: project.id,
    client_name: project.clients.name,
    project_name: project.name,
    task_name: series.task_name,
    estimated_hours: series.estimated_hours,
    day_of_week: series.day_of_week,
    is_completed: false,
    label_ids: series.label_ids ?? [],
    start_time: series.start_time ?? null,
    meeting_url: series.meeting_url ?? null,
    recurrence_id: series.id,
  };
}

// Pictogramme « duplication » (deux feuilles superposées).
const COPY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true" class="w-3.5 h-3.5 pointer-events-none" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5"/></svg>';

// Surface d'une tâche : teinte de son étiquette la plus prioritaire (fond léger + liseré gauche).
const taskSurface = (t) => {
  const main = primaryLabel(t, labels);
  return main ? `${tint(main).card} border-l-[3px] ${tint(main).edge}` : '';
};

// Corps d'une tâche, de haut en bas : origine (client · projet), réunion, titre, pastilles, liens, commentaires.
function taskBodyHTML(t, origin) {
  const done = t.is_completed;
  const main = primaryLabel(t, labels);
  return `
      ${origin ? `<p class="text-xs text-slate-500 truncate mb-1 pr-16" title="${esc(origin)}">${t.project_id
        ? `<a href="#projets/${t.project_id}" draggable="false" class="hover:underline" data-lot="Lot 31">${esc(origin)}</a>` : esc(origin)}</p>` : ''}
      ${isMeeting(t, labels) ? `
      <div class="flex items-center gap-2 mb-1.5" data-lot="Lot 14">
        <span class="text-base font-semibold tabular-nums ${tint(main).text}">${esc(t.start_time || '--:--')}</span>
        ${t.meeting_url ? `<a href="${esc(t.meeting_url)}" target="_blank" rel="noopener noreferrer" draggable="false" title="${esc(t.meeting_url)}"
             class="inline-flex items-center gap-1 text-[11px] font-semibold rounded-md bg-slate-900 text-white px-2 py-1 hover:bg-slate-700 transition">Rejoindre ↗</a>` : ''}
      </div>` : ''}
      <div class="flex items-start gap-2">
        <input type="checkbox" class="chk mt-0.5" ${done ? 'checked' : ''} data-toggle="${t.id}" aria-label="Terminée" />
        <p class="min-w-0 flex-1 text-sm font-medium leading-snug break-words hyphens-auto ${done ? 'line-through text-slate-400' : ''}" lang="fr">${esc(t.task_name)}</p>
      </div>
      <!-- Actions en surimpression au survol : le titre garde toute la largeur de la carte -->
      <div class="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-md bg-white/95 px-1 py-0.5 shadow-sm ring-1 ring-slate-200 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
        <button class="text-slate-400 hover:text-slate-900 leading-none px-0.5" data-duplicate="${t.id}" data-lot="Lot 16"
                title="Dupliquer" aria-label="Dupliquer la tâche">${COPY_ICON}</button>
        <button class="text-slate-400 hover:text-slate-900 text-sm leading-none px-0.5"
                data-edit="${t.id}" data-lot="Lot 1" title="Modifier" aria-label="Modifier">✎</button>
        <button class="text-slate-400 hover:text-red-500 text-base leading-none px-0.5"
                data-unplan="${t.id}" data-lot="Lot 12" title="Retirer du planning (retour dans le sas)" aria-label="Retirer du planning">×</button>
      </div>
      <div class="mt-2 flex flex-wrap items-center gap-1.5">
        <span class="inline-block text-[11px] font-medium text-slate-600 bg-white/70 border border-slate-200 rounded px-1.5 py-0.5">${fmtH(t.estimated_hours)}</span>
        ${labelChipsHTML(t)}
        ${recurrenceBadgeHTML(t)}
        ${taskGroupBadgeHTML(t)}
        ${commentBadgeHTML(t)}
        ${canContinue(t) ? `<button type="button" data-continue="${t.id}" data-lot="Lot 40" title="Temps passé mais travail pas fini : ranger la tâche dans un groupe, à poursuivre dans d’autres séances"
          class="text-[11px] font-medium rounded px-1.5 py-0.5 border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-700 hover:text-white hover:border-indigo-700 transition">À poursuivre</button>` : ''}
        ${canConsign(t) ? `<button type="button" data-consign="${t.id}" data-lot="Lot 23" title="Consigner : archiver tout de suite, avec le temps passé"
          class="text-[11px] font-medium rounded px-1.5 py-0.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition">Consigner</button>` : ''}
      </div>
      ${showLinks ? cardLinksHTML(t) : ''}
      ${openComments.has(t.id) ? `<ul class="mt-2 space-y-1" data-lot="Lot 10">${taskComments(t.id).map(commentHTML).join('')}</ul>` : ''}
      <form class="mt-2 flex items-center gap-1" data-comment-form="${t.id}" data-lot="Lot 10">
        <input name="body" autocomplete="off" maxlength="2000" placeholder="${todoDrafts.has(t.id) ? 'Point à traiter…' : 'Note…'}" aria-label="Ajouter un commentaire à « ${esc(t.task_name)} »"
          class="min-w-0 flex-1 px-2 py-1 text-xs rounded-md bg-slate-900/[.04] border border-transparent placeholder:text-slate-400 focus:bg-white focus:border-slate-300 focus:outline-none" />
        <button type="button" data-comment-mode="${t.id}" data-lot="Lot 20" aria-pressed="${todoDrafts.has(t.id)}"
          title="Le prochain commentaire sera un point à traiter (case à cocher) plutôt qu’une simple note"
          class="shrink-0 text-[11px] font-medium rounded-md border border-transparent px-1.5 py-1 text-slate-400 hover:text-slate-700 transition
                 aria-pressed:bg-amber-100 aria-pressed:text-amber-800 aria-pressed:border-amber-200">À traiter</button>
      </form>`;
}

// Carte seule (tâche unique de son client ce jour-là).
function cardHTML(t) {
  const surface = taskSurface(t);
  return `
    <article class="card group relative ${surface || 'bg-white'} border border-slate-200 rounded-lg p-2.5 shadow-sm cursor-grab active:cursor-grabbing ${surface ? 'hover:shadow-md' : 'hover:border-slate-300'} transition ${t.is_completed ? 'opacity-60' : ''}"
             draggable="true" data-id="${t.id}" data-group="${esc(clientKey(t))}">${taskBodyHTML(t, `${taskClient(t)} · ${taskProject(t)}`)}
    </article>`;
}

// Conteneur client : en-tête « Client · Projet » (ou « Client » si plusieurs projets), puis une ligne par tâche.
function clientGroupHTML(g) {
  if (g.tasks.length === 1) return cardHTML(g.tasks[0]);
  const single = g.projects.length === 1;
  const header = single ? `${g.client} · ${g.projects[0]}` : g.client;
  return `
    <section class="client-group rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden" data-lot="Lot 17" aria-label="${esc(header)}"
             draggable="true" data-group="${esc(g.key)}">
      <p class="px-2.5 pt-2 pb-0.5 text-xs font-medium text-slate-500 truncate cursor-grab active:cursor-grabbing" data-lot="Lot 18"
         title="Glisser pour déplacer tout le conteneur">${esc(header)}</p>
      <div>${g.tasks.map((t, i) => `
        <article class="card group relative ${taskSurface(t)} ${i ? 'border-t border-t-slate-100' : ''} p-2.5 cursor-grab active:cursor-grabbing hover:bg-slate-50/60 transition ${t.is_completed ? 'opacity-60' : ''}"
                 draggable="true" data-id="${t.id}">${taskBodyHTML(t, single ? '' : taskProject(t))}
        </article>`).join('')}
      </div>
    </section>`;
}

const taskComments = (taskId) => comments.filter((c) => c.task_id === taskId);

const BUBBLE = '<svg viewBox="0 0 16 16" aria-hidden="true" class="w-3 h-3 fill-current"><path d="M3 2h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7l-3.5 3v-3H3a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/></svg>';

// Compteur en direct : commentaires non traités (ambre), sinon total (gris) : « notes » si ce ne sont que des notes.
function commentBadgeHTML(t) {
  const { total, notes, pending } = commentCounts(comments, t.id);
  if (!total) return '';
  const cls = pending ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200';
  const label = pending ? `${pending} commentaire${pending > 1 ? 's' : ''} non traité${pending > 1 ? 's' : ''}`
    : notes === total ? `${total} note${total > 1 ? 's' : ''}`
      : `${total} commentaire${total > 1 ? 's' : ''} traité${total > 1 ? 's' : ''}`;
  return `<button type="button" data-comments="${t.id}" aria-expanded="${openComments.has(t.id)}" title="${label}" aria-label="${label}"
    class="inline-flex items-center gap-1 text-[11px] font-medium rounded px-1.5 py-0.5 tabular-nums transition ${cls}">${BUBBLE}${pending || total}</button>`;
}

// Une note n'a pas de case à cocher ; un point à traiter oui. Les boutons de droite (au survol, en surimpression :
// le texte garde toute la largeur) changent la nature du commentaire ou le suppriment.
function commentHTML(c) {
  const lead = c.is_note
    ? '<span class="mt-px w-[15px] shrink-0 text-center text-slate-300 leading-none" title="Note" aria-label="Note">•</span>'
    : `<input type="checkbox" class="chk mt-px" ${c.is_done ? 'checked' : ''} data-comment-toggle="${c.id}" aria-label="Commentaire traité" />`;
  const kind = c.is_note ? 'à traiter' : 'note';
  return `
    <li class="group/c relative flex items-start gap-1.5 text-xs" data-lot="Lot 20">
      ${lead}
      <span class="min-w-0 flex-1 break-words whitespace-pre-line ${c.is_done ? 'line-through text-slate-400' : 'text-slate-700'}">${esc(c.body)}</span>
      <span class="absolute -top-0.5 right-0 flex items-center gap-1.5 rounded bg-white/95 px-1 py-0.5 shadow-sm ring-1 ring-slate-200 opacity-0 group-hover/c:opacity-100 focus-within:opacity-100 transition">
        <button type="button" class="text-[10px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap leading-none"
                data-comment-kind="${c.id}" title="Transformer en ${kind === 'note' ? 'simple note' : 'point à traiter'}" aria-label="Transformer en ${kind === 'note' ? 'simple note' : 'point à traiter'}">→ ${kind}</button>
        <button type="button" class="text-slate-400 hover:text-red-500 leading-none"
                data-delete-comment="${c.id}" title="Supprimer le commentaire" aria-label="Supprimer le commentaire">×</button>
      </span>
    </li>`;
}

// Liens du projet (devis en tête) sous forme de pastilles cliquables.
function cardLinksHTML(t) {
  const list = linksOf(projects.find((p) => p.id === t.project_id), links);
  if (!list.length) return '';
  return `<div class="mt-1.5 flex flex-wrap gap-1" data-lot="Lot 10">${list.map((l) => `
    <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" draggable="false" title="${esc(l.url)}"
       class="max-w-full truncate text-[11px] font-medium rounded px-1.5 py-0.5 border transition ${l.quote
         ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
         : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}">${esc(l.label)}</a>`).join('')}</div>`;
}

// ---- Synthèse de la semaine (Lot 35) : client > projet > tâches et commentaires, sans notion de jour ----
// Un commentaire à traiter ressort (ambre) ; une note et un commentaire traité restent lisibles mais discrets.
function synthCommentHTML(c) {
  const pending = !c.is_note && !c.is_done;
  const mark = c.is_note ? '•' : c.is_done ? '☑' : '☐';
  const state = c.is_note ? 'Note' : c.is_done ? 'Commentaire traité' : 'Commentaire à traiter';
  return `
    <li class="flex items-start gap-2 text-sm rounded ${pending ? 'bg-amber-50 border-l-2 border-amber-400 pl-2 py-0.5 text-amber-900' : c.is_done ? 'text-slate-400' : 'text-slate-600'}">
      <span class="shrink-0 leading-snug" title="${state}" aria-label="${state}">${mark}</span>
      <span class="min-w-0 flex-1 break-words whitespace-pre-line ${c.is_done ? 'line-through' : ''}">${esc(c.body)}</span>
    </li>`;
}

function synthTaskHTML({ task: t, comments: cs }) {
  const done = t.is_completed;
  const time = isMeeting(t, labels) && t.start_time ? `<span class="text-xs font-semibold tabular-nums text-slate-700">${esc(t.start_time)}</span>` : '';
  return `
    <li class="py-1.5">
      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span class="shrink-0 w-3 text-center ${done ? 'text-emerald-600' : 'text-slate-300'}" aria-hidden="true">${done ? '✓' : '–'}</span>
        ${time}
        <span class="min-w-0 text-sm break-words ${done ? 'line-through text-slate-400' : 'font-medium text-slate-900'}" lang="fr">${esc(t.task_name)}</span>
        ${labelChipsHTML(t)}${recurrenceBadgeHTML(t)}
        <span class="ml-auto text-xs tabular-nums text-slate-500">${fmtH(t.estimated_hours)}</span>
      </div>
      ${cs.length ? `<ul class="mt-1 ml-5 space-y-1">${cs.map(synthCommentHTML).join('')}</ul>` : ''}
    </li>`;
}

function synthClientsHTML(list) {
  return list.map((c) => `
    <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="${esc(c.client)}">
      <h3 class="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2">
        <span class="min-w-0 truncate text-base font-semibold">${esc(c.client)}</span>
        <span class="shrink-0 text-xs font-medium tabular-nums text-slate-500">${fmtH(c.hours)}</span>
      </h3>
      ${c.projects.map((p) => `
      <div class="mt-3">
        <h4 class="flex items-baseline justify-between gap-3 text-sm font-semibold text-slate-700">
          <span class="min-w-0 truncate">${p.project_id ? `<a href="#projets/${p.project_id}" class="hover:underline">${esc(p.project)}</a>` : esc(p.project)}</span>
          <span class="shrink-0 text-xs font-medium tabular-nums text-slate-500">${fmtH(p.hours)}</span>
        </h4>
        <ul class="mt-1 divide-y divide-slate-100">${p.tasks.map(synthTaskHTML).join('')}</ul>
      </div>`).join('')}
    </section>`).join('');
}

function renderSynthese() {
  const box = $('#synthese');
  if (box.classList.contains('hidden')) return;
  const s = weekSynthesis(tasks, comments, labels);
  const count = (list) => list.reduce((n, c) => n + c.projects.reduce((m, p) => m + p.tasks.length, 0), 0);
  const planned = count(s.planned);
  const parked = count(s.parked);
  box.innerHTML = `
    <div class="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 class="text-lg font-semibold tracking-tight">Synthèse de la semaine</h2>
      <p class="text-xs text-slate-500 tabular-nums">${plural(planned, 'tâche')} planifiée${planned > 1 ? 's' : ''} · ${fmtH(s.plannedHours)}</p>
    </div>
    ${planned ? `<div class="space-y-3">${synthClientsHTML(s.planned)}</div>`
      : '<p class="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">Aucune tâche planifiée cette semaine.</p>'}
    ${parked ? `
    <div class="mt-6">
      <h3 class="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 text-sm font-semibold">
        <span>Sas d’attente</span>
        <span class="text-xs font-normal text-slate-500 tabular-nums">${plural(parked, 'tâche')} rangée${parked > 1 ? 's' : ''} · ${fmtH(s.parkedHours)}</span>
      </h3>
      <div class="space-y-3">${synthClientsHTML(s.parked)}</div>
    </div>` : ''}`;
}

// Bascule du planning : colonnes par jour ou synthèse (le sas est alors dans la synthèse, la colonne de droite se replie).
let planningMode = 'days';
try { if (localStorage.getItem(PLANNING_MODE_KEY) === 'synthese') planningMode = 'synthese'; } catch { /* stockage indisponible */ }

function setPlanningMode(mode) {
  planningMode = mode;
  const synth = mode === 'synthese';
  $('#board').classList.toggle('hidden', synth);
  $('#synthese').classList.toggle('hidden', !synth);
  $('#planning-aside').classList.toggle('hidden', synth);
  $('#week-zone').classList.toggle('hidden', synth); // la synthèse reprend déjà ces tâches
  $('#planning-main').classList.toggle('lg:col-span-2', !synth);
  $('#planning-main').classList.toggle('lg:col-span-3', synth);
  document.querySelectorAll('[data-planning-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.planningMode === mode)));
  renderSynthese();
}

$('#planning-mode').addEventListener('click', (e) => {
  const mode = e.target.closest('[data-planning-mode]')?.dataset.planningMode;
  if (!mode) return;
  try { localStorage.setItem(PLANNING_MODE_KEY, mode); } catch { /* stockage indisponible */ }
  setPlanningMode(mode);
});

// Sélecteur d'étiquettes d'un formulaire : pastilles à cocher ; conserve la sélection en cours d'un rendu à l'autre.
const formLabels = (form) => [...form.querySelectorAll('input[name="label"]:checked')].map((i) => i.value);

function renderLabelPicker(form, selected = formLabels(form)) {
  const box = form.querySelector('[data-label-picker]');
  box.innerHTML = labels.length ? '<span class="text-xs text-slate-500 mr-0.5">Étiquettes</span>' + [...labels].sort((a, b) => a.position - b.position).map((l) => `
    <label class="cursor-pointer">
      <input type="checkbox" name="label" value="${l.id}" class="peer sr-only" ${selected.includes(l.id) ? 'checked' : ''} />
      <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition
        hover:border-slate-300 peer-checked:border-transparent ${tint(l).on} peer-focus-visible:ring-2 peer-focus-visible:ring-slate-400 peer-checked:[&>.mark]:inline">
        <span class="w-2 h-2 rounded-full ${tint(l).dot}"></span>${esc(l.name)}<span class="mark hidden" aria-hidden="true">✓</span>
      </span>
    </label>`).join('') : '';
  syncMeetingFields(form);
}

// Les champs heure + lien n'apparaissent que si une étiquette « réunion » est cochée.
function syncMeetingFields(form) {
  const meeting = isMeeting({ label_ids: formLabels(form) }, labels);
  form.querySelector('[data-meeting-fields]').classList.toggle('hidden', !meeting);
  return meeting;
}

document.addEventListener('change', (e) => {
  if (e.target.name === 'label' && e.target.form) syncMeetingFields(e.target.form);
});

// Champs réunion d'un formulaire, validés ; null si aucune étiquette « réunion » n'est cochée.
function meetingInput(form) {
  if (!syncMeetingFields(form)) return null;
  return { start_time: parseTime(form.start_time.value) || null, meeting_url: normalizeUrl(form.meeting_url.value) || null };
}

// ---- Zone « Cette semaine » (Lot 38) : tâches prévues sur la semaine sans jour précis ----
// Barre fixée en bas de l'écran, par-dessus le tableau : repliée (titre, compteur), dépliée au clic ou le temps d'un
// glisser-déposer. Les cartes sont celles du tableau, en conteneurs client côte à côte. Zone de dépôt (data-day).
const WEEK_ZONE_KEY = 'planning_week_zone_open';
let weekZoneOpen = false;
try { weekZoneOpen = localStorage.getItem(WEEK_ZONE_KEY) === 'on'; } catch { /* stockage indisponible */ }
let weekZoneDragging = false; // dépliée pendant qu'une tâche est glissée

function syncWeekZone() {
  const open = weekZoneOpen || weekZoneDragging;
  const body = $('#week-zone-body');
  body.classList.toggle('hidden', !open);
  body.style.maxHeight = weekZoneDragging && !weekZoneOpen ? '11rem' : ''; // pendant un glisser, le tableau reste accessible
  $('#week-zone-toggle').setAttribute('aria-expanded', String(open));
  $('#week-zone-chevron').style.transform = open ? 'rotate(180deg)' : '';
}

function renderWeekZone() {
  const list = tasks.filter((t) => t.day_of_week === WEEK);
  const { count, open, hours } = zoneSummary(tasks);
  $('#week-zone-summary').textContent = count
    ? `${plural(count, 'tâche')} · ${fmtH(hours)}${open < count ? ` · ${open} à faire` : ''}` : 'Aucune tâche';
  $('#week-zone-hint').textContent = count ? 'Prévues cette semaine, sans jour précis' : 'Glisse une tâche ici pour la prévoir sans jour précis';
  $('#week-zone-groups').innerHTML = count
    ? groupDay(list, labels).map((g) => `<div class="w-72 shrink-0" data-group="${esc(g.key)}">${clientGroupHTML(g)}</div>`).join('')
    : '<p class="px-1 py-2 text-sm text-slate-400">Aucune tâche : glisse-en une depuis un jour ou le sas, ou choisis « Semaine (sans jour) » en l’ajoutant.</p>';
  syncWeekZone();
}

$('#week-zone-toggle').addEventListener('click', () => {
  weekZoneOpen = !weekZoneOpen;
  try { localStorage.setItem(WEEK_ZONE_KEY, weekZoneOpen ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  syncWeekZone();
});

function render() {
  renderLabelPicker($('#add-form'));
  $('#board').innerHTML = DAYS.map((day) => {
    const list = tasks.filter((t) => t.day_of_week === day);
    const total = list.reduce((s, t) => s + (+t.estimated_hours || 0), 0);
    return `
      <section class="col flex flex-col rounded-xl bg-slate-100/60 p-2 min-h-[200px] md:min-h-[60vh] transition" data-day="${day}">
        <div class="flex items-baseline justify-between px-2 pt-1 pb-2.5">
          <h2 class="text-sm font-semibold">${day}</h2>
          <span class="text-xs font-medium text-slate-500 tabular-nums" data-total="${day}">${fmtH(total)}</span>
        </div>
        <div class="flex flex-col gap-2 flex-1" data-groups>${groupDay(list, labels).map(clientGroupHTML).join('')}</div>
      </section>`;
  }).join('');

  renderWeekZone();
  renderSynthese();
  $('#toggle-links').setAttribute('aria-pressed', String(showLinks));
  const open = tasks.filter((t) => t.day_of_week && !t.is_completed);
  const hours = open.reduce((s, t) => s + (+t.estimated_hours || 0), 0);
  $('#summary').textContent = `${open.length} tâche${open.length > 1 ? 's' : ''} à faire · ${fmtH(hours)}`;

  renderWaiting();
  renderArchives();
  renderHistory();
  renderClients();
  renderProjectPage();
  renderSettings();
  fillProjectList($('#add-form').client_name.value);
  syncProjectEstimate($('#add-form'));
  syncAddGroups($('#add-form'));
}

// Suggestions de projets (datalist partagée) : ceux du client saisi d'abord (en cours, puis terminés), puis les autres.
function fillProjectList(client) {
  $('#projects-list').innerHTML = projectSuggestions(projects, client || '')
    .map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
}
document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('input[list="projects-list"]')) fillProjectList(e.target.form?.client_name?.value);
});
document.addEventListener('input', (e) => {
  if (e.target.form?.id === 'add-form' && (e.target.name === 'client_name' || e.target.name === 'project_name')) {
    syncProjectEstimate(e.target.form);
    syncAddGroups(e.target.form);
  }
  if (e.target.name === 'client_name' && e.target.form?.project_name?.getAttribute('list') === 'projects-list') fillProjectList(e.target.value);
});

// Lot 44 : suggestions du champ Client, filtrées à chaque caractère (remplace la datalist native, qui
// affichait tous les clients). Une seule liste, déplacée sous le champ actif (dans sa <dialog> si besoin,
// pour rester au premier plan). Flèches pour parcourir, Entrée pour choisir, Échap pour fermer ;
// sans suggestion surlignée, Entrée garde la saisie (nouveau client possible).
const clientCombo = { input: null, list: null, items: [], active: -1 };
function clientComboList() {
  if (clientCombo.list) return clientCombo.list;
  const ul = document.createElement('ul');
  ul.id = 'client-suggest';
  ul.dataset.lot = 'Lot 44';
  ul.setAttribute('role', 'listbox');
  ul.setAttribute('aria-label', 'Clients existants');
  ul.className = 'hidden fixed z-50 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 text-sm text-slate-800 shadow-lg';
  ul.addEventListener('mousedown', (e) => {
    e.preventDefault(); // le champ garde le focus
    const li = e.target.closest('[data-i]');
    if (li) pickClient(+li.dataset.i);
  });
  return (clientCombo.list = ul);
}
function placeClientCombo() {
  const { input, list } = clientCombo;
  if (!input) return;
  const r = input.getBoundingClientRect();
  const below = innerHeight - r.bottom - 12;
  const up = below < 140 && r.top > below;
  const room = Math.min(256, up ? r.top - 12 : below);
  const left = Math.max(8, r.left);
  list.style.left = `${left}px`;
  list.style.minWidth = `${Math.max(r.width, 200)}px`;
  list.style.maxWidth = `${Math.max(200, Math.min(420, innerWidth - left - 8))}px`;
  list.style.maxHeight = `${room}px`;
  list.style.top = up ? '' : `${r.bottom + 4}px`;
  list.style.bottom = up ? `${innerHeight - r.top + 4}px` : '';
}
function renderClientCombo() {
  const { list, items, active } = clientCombo;
  list.innerHTML = items.map((c, i) => `
    <li role="option" id="client-opt-${i}" data-i="${i}" aria-selected="${i === active}"
        class="px-3 py-1.5 cursor-pointer whitespace-nowrap truncate hover:bg-slate-100 aria-selected:bg-slate-900 aria-selected:text-white">${esc(c.name)}</li>`).join('');
  clientCombo.input.setAttribute('aria-activedescendant', active >= 0 ? `client-opt-${active}` : '');
  list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}
function openClientCombo(input) {
  const list = clientComboList();
  const host = input.closest('dialog') || document.body;
  if (list.parentNode !== host) host.appendChild(list);
  clientCombo.input = input;
  clientCombo.items = clientSuggestions(clients, input.value);
  clientCombo.active = -1;
  // Rien à proposer, ou le client saisi est déjà le seul possible : liste fermée.
  const done = clientCombo.items.length === 1 && same(clientCombo.items[0].name, input.value);
  if (!clientCombo.items.length || done) return closeClientCombo();
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', 'client-suggest');
  input.setAttribute('aria-expanded', 'true');
  renderClientCombo();
  list.classList.remove('hidden');
  placeClientCombo();
  list.scrollTop = 0;
}
function closeClientCombo() {
  clientCombo.list?.classList.add('hidden');
  clientCombo.input?.setAttribute('aria-expanded', 'false');
  clientCombo.input?.removeAttribute('aria-activedescendant');
  clientCombo.active = -1;
}
const clientComboOpen = () => clientCombo.list && !clientCombo.list.classList.contains('hidden');
function pickClient(i) {
  const { input, items } = clientCombo;
  if (!input || !items[i]) return;
  input.value = items[i].name;
  closeClientCombo();
  clientCombo.picking = true; // l'événement ci-dessous met à jour projets / estimation, sans rouvrir la liste
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  clientCombo.picking = false;
}
document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('[data-client-combo]')) openClientCombo(e.target);
});
document.addEventListener('focusout', (e) => {
  if (e.target === clientCombo.input) closeClientCombo();
});
document.addEventListener('input', (e) => {
  if (!clientCombo.picking && e.target.matches?.('[data-client-combo]')) openClientCombo(e.target);
});
document.addEventListener('keydown', (e) => {
  if (!e.target.matches?.('[data-client-combo]')) return;
  const open = clientComboOpen();
  const n = clientCombo.items.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!open) return openClientCombo(e.target);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    clientCombo.active = clientCombo.active < 0 ? (step > 0 ? 0 : n - 1) : (clientCombo.active + step + n) % n;
    renderClientCombo();
  } else if (e.key === 'Enter' && open && clientCombo.active >= 0) {
    e.preventDefault();
    pickClient(clientCombo.active);
  } else if (e.key === 'Escape' && open) {
    e.preventDefault(); // ferme la liste, pas la fenêtre
    e.stopPropagation();
    closeClientCombo();
  } else if (e.key === 'Tab') {
    closeClientCombo();
  }
});
addEventListener('resize', () => clientComboOpen() && placeClientCombo());
document.addEventListener('scroll', (e) => {
  if (clientComboOpen() && e.target !== clientCombo.list) placeClientCombo();
}, true);

// Tâche rangée dans le dossier de son projet (sas d'attente) : glissable vers un jour du planning.
// Sans cadre : poignée, nom, heures ; modifier / supprimer au survol.
function parkedHTML(t) {
  return `
    <article class="card group flex items-center gap-2 rounded-md px-1.5 py-1.5 cursor-grab active:cursor-grabbing hover:bg-slate-50 transition"
             draggable="true" data-id="${t.id}" data-lot="Lot 32">
      <span aria-hidden="true" class="shrink-0 text-xs leading-none text-slate-300 select-none">⋮⋮</span>
      <p class="min-w-0 flex-1 text-sm break-words ${t.is_completed ? 'line-through text-slate-400' : ''}">${esc(t.task_name)}
        ${taskLabels(t, labels).length || activeSeriesOf(t) ? `<span class="mt-0.5 flex flex-wrap items-center gap-1">${labelChipsHTML(t)}${recurrenceBadgeHTML(t)}</span>` : ''}</p>
      <span class="shrink-0 text-xs tabular-nums text-slate-500">${fmtH(t.estimated_hours)}</span>
      <button class="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-slate-300 hover:text-slate-700 text-sm leading-none transition"
              data-edit="${t.id}" title="Modifier" aria-label="Modifier">✎</button>
      <button class="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-slate-300 hover:text-red-500 text-base leading-none transition"
              data-delete="${t.id}" title="Supprimer définitivement" aria-label="Supprimer définitivement">×</button>
    </article>`;
}

// Affichage du sas : par projet (liste) ou par client (groupes) ; recherche rapide en direct.
let sasView = 'project';
try { if (localStorage.getItem(SAS_VIEW_KEY) === 'client') sasView = 'client'; } catch { /* stockage indisponible */ }
let sasQuery = '';

const sasExpanded = new Set(); // projets dont toutes les tâches rangées sont affichées

// Groupes ouverts d'un projet du sas (Lot 41), au-dessus des tâches rangées : à glisser sur un jour pour ajouter une séance.
function sasGroupsHTML(p) {
  const open = openTaskGroups(taskGroups, p.id);
  if (!open.length) return '';
  return `<div class="mt-1.5 flex flex-col gap-1" data-lot="Lot 41">${open.map((g) => {
    const s = groupStats(g.id, tasks, history);
    const detail = [plural(s.done, 'séance'), `${fmtH(s.hours)} passées`, s.planned && plural(s.planned, 'prévue')].filter(Boolean).join(' · ');
    return `
      <div class="taskgroup group flex items-center gap-2 rounded-md border border-indigo-200 bg-indigo-50/70 px-1.5 py-1.5 cursor-grab active:cursor-grabbing hover:bg-indigo-50 transition"
           draggable="true" data-taskgroup="${g.id}" title="Glisse le groupe sur un jour pour y ajouter une séance">
        <span class="shrink-0 text-indigo-600">${STACK_ICON}</span>
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-medium text-indigo-900 break-words">${esc(g.name)}</span>
          <span class="block text-[11px] text-indigo-700/80 tabular-nums">${detail}</span>
        </span>
        <button type="button" data-close-group="${g.id}" title="Clore le groupe : le travail est terminé"
          class="shrink-0 text-[11px] font-medium rounded px-1.5 py-0.5 border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-700 hover:text-white hover:border-indigo-700 transition">Clore</button>
      </div>`;
  }).join('')}</div>`;
}

// Ligne d'un projet du sas : nom, type, Ouvrir / Archiver, liens rapides, temps, tâches rangées (3 visibles puis « + n autres »).
function sasProjectHTML(p, list) {
  const { shown, more } = parkedVisible(list, sasExpanded.has(p.id));
  const ls = linksOf(p, links);
  const toggle = more ? `+ ${more} autre${more > 1 ? 's' : ''}` : sasExpanded.has(p.id) && list.length > 3 ? 'Réduire' : '';
  return `
      <div class="flex items-center gap-2">
        <button class="min-w-0 flex-1 text-left break-words text-sm font-medium" data-open="${p.id}" title="Ouvrir la page du projet">${esc(p.name)}</button>
        ${p.type ? `<span class="shrink-0 text-xs text-slate-500" data-lot="Lot 17">${esc(p.type)}</span>` : ''}
        ${projectPendingHTML(p)}
        <button class="shrink-0 text-xs text-slate-500 hover:text-slate-900 px-1 py-1 rounded transition" data-open="${p.id}" data-lot="Lot 31"
                title="Ouvrir la page du projet">Ouvrir</button>
        <button class="shrink-0 text-xs text-slate-400 hover:text-slate-900 px-1 py-1 rounded transition" data-finish="${p.id}"
                title="Archiver le projet (terminé)">Archiver</button>
      </div>
      ${ls.length ? `<div class="mt-1.5 flex flex-wrap gap-1" data-lot="Lot 31">${ls.map(clientLinkChip).join('')}</div>` : ''}
      ${budgetHTML(p, list)}
      ${sasGroupsHTML(p)}
      <div class="mt-1 flex flex-col">
        ${shown.length ? shown.map(parkedHTML).join('') : openTaskGroups(taskGroups, p.id).length ? '' : '<p class="px-1.5 py-1 text-xs text-slate-400">Aucune tâche rangée.</p>'}
        ${toggle ? `<button type="button" data-sas-more="${p.id}" class="self-start px-1.5 py-1 text-xs text-slate-500 hover:text-slate-900 transition">${toggle}</button>` : ''}
      </div>`;
}

// Vue Projets : une carte par projet, le client en en-tête.
function folderHTML(p) {
  const client = clients.find((c) => c.id === p.client_id) || p.clients;
  return `
    <li class="folder bg-white border border-slate-200 rounded-xl p-3 shadow-sm cursor-grab active:cursor-grabbing" data-lot="Lot 32"
        draggable="true" data-folder="${p.id}">
      <div class="mb-2 flex items-center gap-2">
        ${logoHTML(client, 'w-8 h-8 shrink-0')}
        <span class="min-w-0 flex-1 truncate text-xs font-medium text-slate-500">${esc(p.clients.name)}</span>
      </div>
      ${sasProjectHTML(p, parkedTasks(tasks, p.id))}
    </li>`;
}

// Vue Clients : une carte par client, ses projets l'un sous l'autre.
function clientFolderHTML(g) {
  const sum = sasSummary(g.projects, tasks);
  const client = clients.find((c) => c.id === g.client.id) || g.client;
  const summary = [plural(sum.projects, 'projet'), sum.parked ? `${plural(sum.parked, 'tâche')} rangée${sum.parked > 1 ? 's' : ''} · ${fmtH(sum.hours)}` : 'aucune tâche rangée'].join(' · ');
  return `
      <li class="bg-white border border-slate-200 rounded-xl p-3 shadow-sm" data-lot="Lot 32">
        <div class="flex items-center gap-2">
          ${logoHTML(client, 'w-8 h-8 shrink-0')}
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-semibold">${esc(g.client.name)}</span>
            <span class="block truncate text-xs text-slate-500">${summary}</span>
          </span>
          <a href="#clients/${g.client.id}" draggable="false" class="shrink-0 text-xs text-slate-500 hover:text-slate-900 px-1.5 py-1 rounded transition">Fiche →</a>
        </div>
        ${g.projects.map((p) => `
        <div class="folder mt-2 pt-2 border-t border-slate-100 cursor-grab active:cursor-grabbing" draggable="true" data-folder="${p.id}">
          ${sasProjectHTML(p, parkedTasks(tasks, p.id))}
        </div>`).join('')}
      </li>`;
}

// Temps effectif / estimé d'un projet du sas : « 12 h / 40 h » et une fine barre (ambre au-delà de l'estimé).
function budgetHTML(p, list = []) {
  const spent = projectTime(tasks, history, p.id).spent;
  const b = budgetStatus(p.estimated_hours, spent);
  const parkedHours = list.reduce((sum, t) => sum + (+t.estimated_hours || 0), 0);
  const parked = list.length ? `<span class="text-slate-400" data-lot="Lot 31">${plural(list.length, 'tâche')} rangée${list.length > 1 ? 's' : ''} · ${fmtH(parkedHours)}</span>` : '';
  if (!b) return spent || parked ? `<p class="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums" data-lot="Lot 22" title="Temps effectif (aucun estimé renseigné)"><span>${spent ? fmtH(spent) : ''}</span>${parked}</p>` : '';
  const tone = b.over ? 'bg-amber-500' : 'bg-slate-900';
  return `
      <div class="mt-1.5" data-lot="Lot 22" title="Temps effectif / temps estimé${b.over ? ' : estimé dépassé' : ''}">
        <p class="flex items-center justify-between gap-2 text-[11px] tabular-nums ${b.over ? 'font-medium text-amber-700' : 'text-slate-500'}"><span>${fmtH(b.spent)} / ${fmtH(b.estimated)}</span>${parked}</p>
        <div class="mt-0.5 h-1 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${b.pct}"
             aria-label="Avancement du temps effectif sur l’estimé"><div class="h-full rounded-full ${tone}" style="width:${b.pct}%"></div></div>
      </div>`;
}

function projectPendingHTML(p) {
  const n = pendingByProject(comments, tasks.concat(history), p.id);
  return n ? `<span class="shrink-0 inline-flex items-center gap-1 mt-0.5 text-[11px] font-medium bg-amber-100 text-amber-800 rounded px-1.5 py-0.5 tabular-nums"
    title="${n} commentaire${n > 1 ? 's' : ''} non traité${n > 1 ? 's' : ''}" data-lot="Lot 10">${BUBBLE}${n}</span>` : '';
}

// Sas d'attente : projets en cours sans tâche planifiée dans la semaine, ou ayant des tâches rangées dans leur dossier.
function renderWaiting() {
  const waiting = filterProjects(sortFolders(waitingProjects(projects, tasks, taskGroups)), sasQuery);
  const groups = sasView === 'client' ? groupByClient(waiting) : [];
  $('#waiting-count').textContent = sasView === 'client' && waiting.length ? `${plural(groups.length, 'client')} · ${plural(waiting.length, 'projet')}` : plural(waiting.length, 'projet');
  document.querySelectorAll('[data-sas-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sasView === sasView)));
  let html;
  if (!waiting.length) {
    html = `<li class="text-sm text-slate-400 py-1">${sasQuery.trim()
      ? 'Aucun projet du sas ne correspond à la recherche.'
      : 'Tous les projets en cours ont au moins une tâche cette semaine.'}</li>`;
  } else if (sasView === 'client') {
    html = groups.map(clientFolderHTML).join('');
  } else {
    html = waiting.map(folderHTML).join('');
  }
  $('#waiting-list').innerHTML = html;
  renderSasResults();
}

// Résultats de la recherche rapide : clients puis projets (terminés compris), accès direct à la fiche.
function renderSasResults() {
  const box = $('#sas-results');
  const hits = searchEntities(clients, projects, sasQuery);
  const n = hits.clients.length + hits.projects.length;
  box.classList.toggle('hidden', !sasQuery.trim());
  if (!sasQuery.trim()) return;
  const row = (attr, id, title, sub, badge) => `
    <li><button type="button" ${attr}="${id}" class="w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-sm hover:bg-slate-50 focus-visible:bg-slate-50 transition">
      <span class="min-w-0 flex-1"><span class="block truncate font-medium">${esc(title)}</span><span class="block truncate text-xs text-slate-500">${esc(sub)}</span></span>
      ${badge}
    </button></li>`;
  const tag = (t, cls = 'bg-slate-100 text-slate-600') => `<span class="shrink-0 text-[11px] font-medium ${cls} rounded px-1.5 py-0.5">${t}</span>`;
  box.innerHTML = n
    ? hits.clients.map((c) => row('data-result-client', c.id, c.name, c.website ? hostOf(c.website) : 'Fiche client', tag('Client'))).join('')
      + hits.projects.map((p) => row('data-result-project', p.id, p.name, [p.clients.name, p.type, p.year].filter(Boolean).join(' · '),
        p.status === 'termine' ? tag('Terminé') : tag('Projet', 'bg-emerald-50 text-emerald-700'))).join('')
    : '<li class="px-2.5 py-2 text-sm text-slate-400">Aucun client ni projet trouvé.</li>';
}

function openResult(target) {
  const clientId = target.closest('[data-result-client]')?.dataset.resultClient;
  const projectId = target.closest('[data-result-project]')?.dataset.resultProject;
  if (!clientId && !projectId) return false;
  sasQuery = '';
  $('#sas-search').value = '';
  renderWaiting();
  if (clientId) location.hash = `#clients/${clientId}`;
  else goProject(projectId);
  return true;
}

$('#sas-search').addEventListener('input', (e) => {
  sasQuery = e.target.value;
  renderWaiting();
});

$('#sas-search').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    sasQuery = '';
    e.target.value = '';
    renderWaiting();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const first = $('#sas-results button');
    if (first) openResult(first);
  }
});

$('#sas-view').addEventListener('click', (e) => {
  const view = e.target.dataset.sasView;
  if (!view) return;
  sasView = view;
  try { localStorage.setItem(SAS_VIEW_KEY, view); } catch { /* stockage indisponible */ }
  renderWaiting();
});

// Page Archives : projets terminés (groupés par client) et tâches consignées (Lot 23).
function renderArchives() {
  const done = projects.filter((p) => p.status === 'termine');
  const consigned = consignedTasks(history);
  $('#archives-count').textContent = done.length + consigned.length;
  const byClient = new Map();
  done.forEach((p) => {
    if (!byClient.has(p.clients.name)) byClient.set(p.clients.name, []);
    byClient.get(p.clients.name).push(p);
  });
  const projectsHTML = done.length
    ? [...byClient].sort((a, b) => a[0].localeCompare(b[0])).map(([client, list]) => `
        <section>
          <h4 class="text-sm font-semibold mb-2">${esc(client)}</h4>
          <ul class="flex flex-col gap-2">
            ${list.map((p) => {
              const o = projectOverview(p, tasks, history);
              const sub = [p.type, p.year, plural(o.count, 'tâche')].filter(Boolean).join(' · ');
              return `
              <li class="flex flex-wrap items-center gap-x-4 gap-y-2 bg-white border border-slate-200 rounded-lg px-3 py-3 shadow-sm">
                <span class="min-w-0 flex-1 basis-48">
                  <span class="block text-sm font-medium truncate">${esc(p.name)}</span>
                  <span class="block text-xs text-slate-500 truncate" data-lot="Lot 31">${esc(sub)}</span>
                </span>
                <span class="w-28 shrink-0" data-lot="Lot 31">${o.estimated !== null
                  ? `<span class="block text-xs tabular-nums text-slate-500">${fmtH(o.spent)} / ${fmtH(o.estimated)}</span>
                     <span class="mt-1 block h-1 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${o.pct}"
                       aria-label="Temps passé sur l’estimé"><span class="block h-full rounded-full ${o.over ? 'bg-amber-500' : 'bg-slate-300'}" style="width:${o.pct}%"></span></span>`
                  : `<span class="block text-xs tabular-nums text-slate-400">${o.spent ? `${fmtH(o.spent)} · sans estimé` : '—'}</span>`}</span>
                <span class="ml-auto flex shrink-0 items-center gap-1.5">
                  <button class="text-sm px-3 py-1.5 rounded-lg border border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition" data-lot="Lot 31"
                          data-open-project="${p.id}" title="Ouvrir la page du projet">Ouvrir</button>
                  <button class="text-sm font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 transition"
                          data-reopen="${p.id}">Rouvrir</button>
                  <button class="text-sm font-medium px-3 py-1.5 rounded-lg border border-transparent text-slate-500 hover:text-red-700 hover:bg-red-50 transition" data-lot="Lot 24"
                          data-delete-project="${p.id}" title="Supprimer définitivement le projet et ses tâches" aria-label="Supprimer définitivement le projet ${esc(p.name)}">Supprimer</button>
                </span>
              </li>`;
            }).join('')}
          </ul>
        </section>`).join('')
    : '<p class="text-sm text-slate-400">Aucun projet archivé pour le moment.</p>';
  const consignedHTML = consigned.length
    ? `<ul class="flex flex-col gap-2">${consigned.map((t) => {
        const week = weeks.find((w) => w.id === t.week_id);
        const spent = hoursSpent(t);
        return `
          <li class="flex flex-wrap items-center gap-x-3 gap-y-2 bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm">
            <span class="min-w-0 flex-1 basis-56">
              <span class="block text-xs text-slate-500 truncate">${esc(taskClient(t))} · ${esc(taskProject(t))}</span>
              <span class="block text-sm font-medium truncate">${esc(t.task_name)}</span>
              <span class="block text-xs text-slate-500 tabular-nums">
                <span title="Heures prévues puis temps passé">${fmtH(t.estimated_hours)} prévues · <span class="font-medium ${spent > (+t.estimated_hours || 0) ? 'text-amber-700' : 'text-slate-700'}">${fmtH(spent)} passées</span></span>
                · ${esc(fmtDate(t.consigned_at, SHORT_DATE))} · ${week ? `semaine close le ${esc(fmtDate(week.closed_at, SHORT_DATE))}` : 'prochaine semaine'}
              </span>
            </span>
            <span class="ml-auto flex shrink-0 items-center gap-1.5">
              ${canUnconsign(t) ? `<button class="text-sm font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 transition"
                      data-unconsign="${t.id}" title="Remettre la tâche dans le planning">Rétablir</button>` : ''}
              <button class="text-sm font-medium px-3 py-1.5 rounded-lg border border-transparent text-slate-500 hover:text-red-700 hover:bg-red-50 transition" data-lot="Lot 24"
                      data-delete-consigned="${t.id}" title="Supprimer définitivement la tâche" aria-label="Supprimer définitivement la tâche ${esc(t.task_name)}">Supprimer</button>
            </span>
          </li>`;
      }).join('')}</ul>`
    : '<p class="text-sm text-slate-400">Aucune tâche consignée : « Consigner » apparaît sur une tâche terminée du planning.</p>';
  $('#archives-list').innerHTML = `
    <section class="space-y-3" data-lot="Lot 2">
      <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Projets archivés <span class="ml-1 font-medium tabular-nums">${done.length}</span></h3>
      <div class="space-y-5">${projectsHTML}</div>
    </section>
    <section class="space-y-3" data-lot="Lot 23">
      <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Tâches consignées <span class="ml-1 font-medium tabular-nums">${consigned.length}</span></h3>
      ${consignedHTML}
    </section>`;
}

// Navigation par onglets (hash) : une vue #<nom>-view par onglet.
const ROUTES = ['planning', 'history', 'clients', 'projets', 'archives', 'settings'];
const TAB_OF = { projets: 'clients' }; // la page projet n'a pas d'onglet : elle reste sous « Clients »
const currentRoute = () => routeOf(location.hash, ROUTES);

function route() {
  const active = currentRoute();
  const tabName = TAB_OF[active] ?? active;
  ROUTES.forEach((name) => {
    $(`#${name}-view`).classList.toggle('hidden', name !== active);
    const tab = $(`#tab-${name}`);
    if (!tab) return;
    if (name === tabName) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  renderClients();
  renderProjectPage();
  if (active === 'projets') window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', route);

// ---------- Actions ----------
$('#add-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  let meeting;
  let recurrence;
  let projectHours = null;
  let spent;
  try {
    meeting = meetingInput(f);
    recurrence = recurrenceInput(f);
    spent = spentInput({ spent: f.already_spent.checked, actual: f.actual_hours.value, day: f.day_of_week.value, recurrence: f.recurrence.value });
    if (!f.querySelector('[data-project-estimate]').classList.contains('hidden')) projectHours = parseOptionalHours(f.project_hours.value);
  } catch (ex) { showError(ex.message); return; }
  const draft = {
    project_hours: projectHours,
    client: f.client_name.value,
    project: f.project_name.value,
    task_name: f.task_name.value.trim(),
    estimated_hours: parseFloat(f.estimated_hours.value) || 0,
    day_of_week: f.day_of_week.value || null,
    label_ids: formLabels(f),
    start_time: meeting?.start_time ?? null,
    meeting_url: meeting?.meeting_url ?? null,
    recurrence,
    ...spent,
    task_group_id: f.task_group_id.value || null,
  };
  // Tâche ajoutée directement dans le sas : on demande dans quel projet la ranger.
  if (!draft.day_of_week) return openAssign(draft);
  run(async () => {
    await createTask(await ensureProject(draft.client, draft.project, draft.project_hours), draft);
    resetAddForm();
  });
});

function resetAddForm() {
  const f = $('#add-form');
  f.task_name.value = '';
  f.estimated_hours.value = '';
  f.project_hours.value = '';
  f.start_time.value = '';
  f.meeting_url.value = '';
  renderLabelPicker(f, []);
  f.recurrence.value = '';
  f.already_spent.checked = false;
  f.actual_hours.value = '';
  syncRecurrenceFields(f);
  syncSpentFields(f);
  syncProjectEstimate(f);
  f.task_group_id.value = '';
  syncAddGroups(f);
  f.task_name.focus();
}

// Sélecteur « Groupe » du formulaire d'ajout (Lot 42) : visible si le client + projet saisis désignent un projet
// existant qui a des groupes ouverts. Le choix en cours est gardé tant qu'il reste valable.
function syncAddGroups(form) {
  const p = findProject(projects, form.client_name.value, form.project_name.value);
  const open = p ? openTaskGroups(taskGroups, p.id) : [];
  const select = form.task_group_id;
  const keep = open.some((g) => g.id === select.value) ? select.value : '';
  const html = '<option value="">Aucun groupe</option>' + open.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
  if (select.innerHTML !== html) select.innerHTML = html;
  select.value = keep;
  form.querySelector('[data-add-group]').classList.toggle('hidden', !open.length);
}

// Choisir un groupe préremplit le nom de la tâche (si vide, ou s'il reprenait le nom d'un autre groupe).
document.addEventListener('change', (e) => {
  if (e.target.form?.id !== 'add-form' || e.target.name !== 'task_group_id') return;
  const f = e.target.form;
  const g = taskGroups.find((x) => x.id === e.target.value);
  if (g && (!f.task_name.value.trim() || taskGroups.some((x) => same(x.name, f.task_name.value)))) f.task_name.value = g.name;
});

// Le champ « temps estimé » n'apparaît que si client + projet saisis n'existent pas encore (projet créé à l'ajout).
function syncProjectEstimate(form) {
  const client = form.client_name.value.trim();
  const project = form.project_name.value.trim();
  const isNew = !!client && !!project && !projects.some((p) => same(p.name, project) && same(p.clients.name, client));
  form.querySelector('[data-project-estimate]').classList.toggle('hidden', !isNew);
}

async function createTask(project, draft) {
  const series = draft.recurrence ? await createSeries(draft.recurrence, {
    project_id: project.id,
    task_name: draft.task_name,
    estimated_hours: draft.estimated_hours,
    label_ids: draft.label_ids ?? [],
    start_time: draft.start_time ?? null,
    meeting_url: draft.meeting_url ?? null,
  }) : null;
  const [created] = await db.insert({
    recurrence_id: series?.id ?? null,
    project_id: project.id,
    client_name: project.clients.name,
    project_name: project.name,
    task_name: draft.task_name,
    estimated_hours: draft.estimated_hours,
    day_of_week: draft.day_of_week,
    is_completed: draft.is_completed ?? false,
    actual_hours: draft.actual_hours ?? null,
    // Groupe choisi (Lot 42) : seulement s'il appartient bien au projet retenu (le sas peut proposer un autre projet).
    ...(taskGroups.some((g) => g.id === draft.task_group_id && g.project_id === project.id) ? { task_group_id: draft.task_group_id } : {}),
    label_ids: draft.label_ids ?? [],
    start_time: draft.start_time ?? null,
    meeting_url: draft.meeting_url ?? null,
  });
  tasks.push(created);
  render();
}

async function reopenIfArchived(project) {
  if (project.status === 'en_cours') return;
  await api('projects', `?id=eq.${project.id}`, { method: 'PATCH', body: { status: 'en_cours' } });
  project.status = 'en_cours';
}

// Modale d'affectation : projets suggérés, ou création d'un nouveau projet.
const assignDialog = $('#assign-dialog');
const assignForm = $('#assign-form');

const suggestProjects = (client, project) => suggestFrom(projects, client, project);

function openAssign(draft) {
  assignForm.dataset.draft = JSON.stringify(draft);
  const sugg = suggestProjects(draft.client, draft.project);
  const hasExact = sugg.some((s) => s.exact);
  $('#assign-task').textContent = draft.task_name;
  $('#assign-options').innerHTML = sugg.map((s, i) => `
    <label class="flex items-start gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
      <input type="radio" name="assign_to" value="${s.p.id}" class="mt-1" ${i === 0 && hasExact ? 'checked' : ''} />
      <span class="min-w-0 text-sm">
        <span class="font-medium">${esc(s.p.name)}</span>
        <span class="text-slate-500"> · ${esc(s.p.clients.name)}</span>
        ${s.exact ? '<span class="ml-1 text-[11px] font-medium bg-amber-100 text-amber-800 rounded px-1.5 py-0.5">Suggéré</span>' : ''}
        ${s.p.status !== 'en_cours' ? '<span class="block text-xs text-slate-500">Archivé : sera rouvert</span>' : ''}
      </span>
    </label>`).join('') + `
    <label class="flex items-start gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
      <input type="radio" name="assign_to" value="new" class="mt-1" ${hasExact ? '' : 'checked'} />
      <span class="min-w-0 flex-1 text-sm space-y-1.5">
        <span class="block font-medium">Créer un nouveau projet</span>
        <span class="grid grid-cols-2 gap-1.5">
          <input name="new_client" value="${esc(draft.client)}" placeholder="Client" aria-label="Client du nouveau projet" data-client-combo
            class="px-2.5 py-1.5 text-sm rounded-lg bg-slate-50 border border-transparent focus:bg-white focus:border-slate-300 focus:outline-none" />
          <input name="new_project" value="${esc(draft.project)}" placeholder="Projet" aria-label="Nom du nouveau projet"
            class="px-2.5 py-1.5 text-sm rounded-lg bg-slate-50 border border-transparent focus:bg-white focus:border-slate-300 focus:outline-none" />
        </span>
      </span>
    </label>`;
  $('#assign-error').classList.add('hidden');
  assignDialog.showModal();
}

assignDialog.addEventListener('click', (e) => { if (e.target === assignDialog) assignDialog.close(); });
$('#assign-cancel').addEventListener('click', () => assignDialog.close());

assignForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#assign-error');
  err.classList.add('hidden');
  try {
    const draft = JSON.parse(f.dataset.draft);
    const target = new FormData(f).get('assign_to');
    let project;
    if (target === 'new') {
      if (!f.new_project.value.trim()) throw new Error('Le nom du projet est obligatoire.');
      project = await ensureProject(f.new_client.value, f.new_project.value, draft.project_hours);
    } else {
      project = projects.find((x) => x.id === target);
    }
    await reopenIfArchived(project);
    await createTask(project, draft);
    assignDialog.close();
    resetAddForm();
    toast(`Tâche rangée dans « ${project.name} »`);
  } catch (ex) {
    console.error(ex);
    err.textContent = ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message;
    err.classList.remove('hidden');
  }
});

// Les cartes vivent dans le tableau des jours et dans la zone « Cette semaine » (Lot 38) : mêmes actions des deux côtés.
const onBoards = (type, fn) => [$('#board'), $('#week-zone')].forEach((el) => el.addEventListener(type, fn));

// Commentaires : ajout direct depuis la carte, coche « traité », suppression, dépliage.
onBoards('submit', (e) => {
  const taskId = e.target.dataset.commentForm;
  if (!taskId) return;
  e.preventDefault();
  const input = e.target.body;
  let body;
  try { body = parseComment(input.value); } catch (ex) { toast(ex.message, 'error'); return; }
  run(async () => {
    const [created] = await api('task_comments', '', { method: 'POST', body: { task_id: taskId, body, is_note: !todoDrafts.has(taskId) }, prefer: 'return=representation' });
    comments.push(created);
    openComments.add(taskId);
    todoDrafts.delete(taskId); // retour au mode « note » pour le commentaire suivant
    render();
    document.querySelector(`[data-comment-form="${taskId}"] input`)?.focus();
  });
});

function toggleComment(id, done) {
  const c = comments.find((x) => x.id === id);
  if (!c) return;
  const prev = c.is_done;
  c.is_done = done;
  render();
  run(() => api('task_comments', `?id=eq.${id}`, { method: 'PATCH', body: { is_done: done } }), () => { c.is_done = prev; });
}

function deleteComment(id) {
  const snapshot = comments;
  comments = comments.filter((x) => x.id !== id);
  render();
  run(() => api('task_comments', `?id=eq.${id}`, { method: 'DELETE' }), () => { comments = snapshot; });
}

// Transforme un commentaire en note ou en point à traiter (repart non traité).
function setCommentKind(id) {
  const c = comments.find((x) => x.id === id);
  if (!c) return;
  const prev = { is_note: c.is_note, is_done: c.is_done };
  const patch = commentKindPatch(!c.is_note);
  Object.assign(c, patch);
  render();
  run(() => api('task_comments', `?id=eq.${id}`, { method: 'PATCH', body: patch }), () => { Object.assign(c, prev); });
}

// Suppression et changement de nature d'un commentaire (fiches projet et historique).
function onCommentEdit(e) {
  const del = e.target.dataset.deleteComment;
  if (del) { deleteComment(del); return true; }
  const kind = e.target.dataset.commentKind;
  if (kind) { setCommentKind(kind); return true; }
  return false;
}

function onCommentAction(e) {
  const toggle = e.target.closest('[data-comments]')?.dataset.comments;
  if (toggle) {
    if (openComments.has(toggle)) openComments.delete(toggle); else openComments.add(toggle);
    render();
    return true;
  }
  // Note / à traiter pour le prochain commentaire : mise à jour sur place (le texte déjà saisi est conservé).
  const mode = e.target.closest('[data-comment-mode]');
  if (mode) {
    const id = mode.dataset.commentMode;
    if (todoDrafts.has(id)) todoDrafts.delete(id); else todoDrafts.add(id);
    const todo = todoDrafts.has(id);
    mode.setAttribute('aria-pressed', String(todo));
    mode.form.body.placeholder = todo ? 'Point à traiter…' : 'Note…';
    mode.form.body.focus();
    return true;
  }
  return onCommentEdit(e);
}

onBoards('change', (e) => {
  const commentId = e.target.dataset.commentToggle;
  if (commentId) return toggleComment(commentId, e.target.checked);
  const id = e.target.dataset.toggle;
  if (id) toggleTask(id, e.target.checked);
});

function toggleTask(id, checked) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  const prev = t.is_completed;
  t.is_completed = checked;
  render();
  run(() => db.update(id, { is_completed: t.is_completed }), () => { t.is_completed = prev; });
}

// Fiche client : les tâches de la semaine se cochent comme dans le planning
$('#client-page').addEventListener('change', (e) => {
  const id = e.target.dataset.toggle;
  if (id) toggleTask(id, e.target.checked);
});

// Édition / suppression : cartes du planning et tâches rangées dans le sas
function onTaskAction(e) {
  if (onCommentAction(e)) return;
  const consign = e.target.closest('[data-consign]')?.dataset.consign;
  if (consign) return openConsign(consign);
  const cont = e.target.closest('[data-continue]')?.dataset.continue;
  if (cont) return openContinue(cont);
  const editId = e.target.dataset.edit;
  if (editId) return openEdit(editId);
  const dup = e.target.closest('[data-duplicate]')?.dataset.duplicate;
  if (dup) return openDuplicate(dup);
  const unplan = e.target.dataset.unplan;
  if (unplan) return unplanTask(unplan);
  const id = e.target.dataset.delete;
  if (id) deleteTaskForever(id);
}

// Duplication : choix de la destination (jour ou sas), jour actuel présélectionné.
const duplicateDialog = $('#duplicate-dialog');

function openDuplicate(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  duplicateDialog.dataset.id = id;
  $('#duplicate-task').textContent = t.task_name;
  const btn = (day, label, extra = '') => {
    const current = (t.day_of_week ?? '') === day;
    return `<button type="button" data-duplicate-to="${day}" ${current ? 'aria-current="true"' : ''}
      class="${extra} px-3 py-2 text-sm font-medium rounded-lg border transition ${current
        ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-700'
        : 'border-slate-200 bg-white hover:bg-slate-100'}">${label}${current ? ' <span class="text-xs font-normal opacity-75">(actuel)</span>' : ''}</button>`;
  };
  $('#duplicate-targets').innerHTML = DAYS.map((d) => btn(d, d)).join('') + btn(WEEK, 'Semaine (sans jour)', 'col-span-2') + btn('', 'Sas d’attente', 'col-span-2');
  duplicateDialog.showModal();
  ($('#duplicate-targets [aria-current]') || $('#duplicate-targets button')).focus();
}

// Le modèle peut être une tâche du planning ou une tâche archivée (bouton de l'Historique, Lot 21).
async function duplicateTask(id, day) {
  const t = tasks.find((x) => x.id === id) ?? history.find((x) => x.id === id);
  if (!t) return;
  const p = projects.find((x) => x.id === t.project_id);
  await run(async () => {
    const [created] = await db.insert(duplicateRow(t, day || null, taskGroups));
    // Copie rangée dans le sas d'un projet terminé : on le rouvre, sinon elle serait invisible.
    if (!day && p && p.status !== 'en_cours') await reopenIfArchived(p);
    tasks.push(created);
    render();
    toast(day ? `Tâche dupliquée ${day === WEEK ? 'dans « Cette semaine »' : `sur ${day}`}` : 'Tâche dupliquée dans le sas');
  });
}

$('#duplicate-targets').addEventListener('click', (e) => {
  const target = e.target.closest('[data-duplicate-to]');
  if (!target) return;
  duplicateDialog.close();
  duplicateTask(duplicateDialog.dataset.id, target.dataset.duplicateTo);
});
$('#duplicate-cancel').addEventListener('click', () => duplicateDialog.close());
duplicateDialog.addEventListener('click', (e) => { if (e.target === duplicateDialog) duplicateDialog.close(); });

// Consigner (Lot 23) : une tâche terminée est archivée tout de suite, avec le temps réellement passé.
const consignDialog = $('#consign-dialog');
const consignForm = $('#consign-form');

function openConsign(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t || !canConsign(t)) return;
  consignForm.dataset.id = id;
  $('#consign-task').textContent = t.task_name;
  $('#consign-planned').textContent = `(prévu : ${fmtH(t.estimated_hours)})`;
  consignForm.actual_hours.value = t.actual_hours ?? t.estimated_hours;
  const n = pendingCount(comments, id);
  const warn = $('#consign-pending');
  warn.textContent = n ? `${plural(n, 'commentaire')} non traité${n > 1 ? 's' : ''} : ${n > 1 ? 'ils resteront visibles' : 'il restera visible'} dans le détail du projet.` : '';
  warn.classList.toggle('hidden', !n);
  $('#consign-error').classList.add('hidden');
  consignDialog.showModal();
  consignForm.actual_hours.select();
}

consignForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('#consign-error');
  err.classList.add('hidden');
  const t = tasks.find((x) => x.id === consignForm.dataset.id);
  if (!t) { consignDialog.close(); return; }
  let hours;
  try { hours = parseOptionalHours(consignForm.actual_hours.value); } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); return; }
  const patch = consignPatch(hours, new Date().toISOString());
  const before = { actual_hours: t.actual_hours ?? null, consigned_at: null, archived_at: null, is_completed: true };
  consignDialog.close();
  tasks = tasks.filter((x) => x.id !== t.id);
  Object.assign(t, patch);
  history = [t, ...history];
  render();
  run(
    async () => {
      await db.update(t.id, patch);
      toast(`« ${t.task_name} » consignée`, 'success', { label: 'Annuler', run: () => unconsignTask(t.id) });
    },
    () => { history = history.filter((x) => x.id !== t.id); Object.assign(t, before); tasks.push(t); }
  );
});
$('#consign-cancel').addEventListener('click', () => consignDialog.close());
consignDialog.addEventListener('click', (e) => { if (e.target === consignDialog) consignDialog.close(); });

// ---- À poursuivre (Lot 40) : une tâche cochée devient une séance d'un groupe (nouveau, ou ouvert du même projet) ----
const continueDialog = $('#continue-dialog');
const continueForm = $('#continue-form');

// Le champ ou la liste utilisés choisissent l'option correspondante (rien n'est grisé : un clic direct suffit).
function syncContinueMode(mode) {
  if (mode) continueForm.mode.value = mode;
}
continueForm.group_name.addEventListener('focus', () => syncContinueMode('new'));
continueForm.group_id.addEventListener('focus', () => syncContinueMode('existing'));

function openContinue(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t || !canContinue(t)) return;
  const open = openTaskGroups(taskGroups, t.project_id);
  continueForm.dataset.id = id;
  $('#continue-task').textContent = t.task_name;
  continueForm.group_name.value = t.task_name;
  continueForm.group_id.innerHTML = open.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
  continueForm.querySelector('[data-continue-existing]').classList.toggle('hidden', !open.length);
  // Un groupe ouvert du même nom que la tâche : c'est sans doute la suite, on le présélectionne.
  const sameName = open.find((g) => same(g.name, t.task_name));
  syncContinueMode(sameName ? 'existing' : 'new');
  if (sameName) continueForm.group_id.value = sameName.id;
  $('#continue-error').classList.add('hidden');
  continueDialog.showModal();
  if (!sameName) continueForm.group_name.select();
}


continueForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('#continue-error');
  err.classList.add('hidden');
  const t = tasks.find((x) => x.id === continueForm.dataset.id);
  if (!t) { continueDialog.close(); return; }
  const isNew = continueForm.mode.value !== 'existing';
  const name = continueForm.group_name.value.trim();
  const problem = isNew ? groupNameError(taskGroups, t.project_id, name) : (continueForm.group_id.value ? '' : 'Choisis un groupe.');
  if (problem) { err.textContent = problem; err.classList.remove('hidden'); return; }
  continueDialog.close();
  run(async () => {
    const group = isNew
      ? (await groupCall(() => api('task_groups', '', { method: 'POST', body: { project_id: t.project_id, name }, prefer: 'return=representation' })))[0]
      : taskGroups.find((g) => g.id === continueForm.group_id.value);
    if (isNew) taskGroups.push(group);
    await groupCall(() => db.update(t.id, { task_group_id: group.id }));
    t.task_group_id = group.id;
    render();
    toast(isNew ? `Groupe « ${group.name} » créé` : `Séance ajoutée au groupe « ${group.name} »`, 'success', {
      label: 'Annuler',
      run: () => undoContinue(t.id, isNew ? group.id : null),
    });
  });
});

// Annulation : la tâche quitte le groupe ; un groupe créé à l'instant est supprimé.
function undoContinue(taskId, createdGroupId) {
  const t = tasks.find((x) => x.id === taskId);
  if (!t) return;
  const groupId = t.task_group_id;
  t.task_group_id = null;
  const removed = createdGroupId ? taskGroups.find((g) => g.id === createdGroupId) : null;
  if (removed) taskGroups = taskGroups.filter((g) => g.id !== createdGroupId);
  render();
  run(async () => {
    await db.update(taskId, { task_group_id: null });
    if (removed) await api('task_groups', `?id=eq.${createdGroupId}`, { method: 'DELETE' });
  }, () => { t.task_group_id = groupId; if (removed) taskGroups.push(removed); });
}

$('#continue-cancel').addEventListener('click', () => continueDialog.close());
continueDialog.addEventListener('click', (e) => { if (e.target === continueDialog) continueDialog.close(); });

// Rétablir une tâche consignée dans le planning, tant que la semaine qui la compte n'est pas close.
function unconsignTask(id) {
  const t = history.find((x) => x.id === id);
  if (!t || !canUnconsign(t)) return;
  const before = { archived_at: t.archived_at, consigned_at: t.consigned_at };
  const patch = unconsignPatch();
  history = history.filter((x) => x.id !== id);
  Object.assign(t, patch);
  tasks.push(t);
  render();
  run(() => db.update(id, patch), () => { tasks = tasks.filter((x) => x.id !== id); Object.assign(t, before); history = [t, ...history]; });
}

// Retire une tâche du planning : elle retourne dans le dossier de son projet (sas), projet rouvert si besoin.
function unplanTask(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t?.day_of_week) return;
  const day = t.day_of_week;
  const p = projects.find((x) => x.id === t.project_id);
  const reopen = p && p.status !== 'en_cours';
  t.day_of_week = null;
  if (reopen) p.status = 'en_cours';
  render();
  run(async () => {
    await db.update(id, { day_of_week: null });
    if (reopen) await api('projects', `?id=eq.${p.id}`, { method: 'PATCH', body: { status: 'en_cours' } });
    toast(`« ${t.task_name} » est retournée dans le sas`, 'success', {
      label: 'Annuler',
      run: () => {
        t.day_of_week = day;
        render();
        run(() => db.update(id, { day_of_week: day }), () => { t.day_of_week = null; });
      },
    });
  }, () => { t.day_of_week = day; if (reopen) p.status = 'termine'; });
}

// Suppression définitive (sas ou modale d'édition), toujours confirmée ; les commentaires partent avec la tâche.
async function deleteTaskForever(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return false;
  const n = taskComments(id).length;
  const ok = await askConfirm({
    title: 'Supprimer définitivement la tâche ?',
    message: `« ${t.task_name} » sera supprimée${n > 1 ? ` avec ses ${n} commentaires` : n ? ' avec son commentaire' : ''}. Cette action est irréversible.`
      + (activeSeriesOf(t) ? '\nLa répétition continue : une nouvelle occurrence sera créée à la prochaine semaine concernée. Pour l’arrêter : Réglages › Tâches récurrentes.' : ''),
    confirmLabel: 'Supprimer',
    danger: true,
  });
  if (!ok) return false;
  const snapshot = { tasks, comments };
  tasks = tasks.filter((x) => x.id !== id);
  comments = comments.filter((c) => c.task_id !== id);
  render();
  run(() => db.remove(id), () => { ({ tasks, comments } = snapshot); });
  return true;
}
onBoards('click', onTaskAction);
$('#waiting').addEventListener('click', onTaskAction);

// Drag & drop : tâches et conteneurs client (jours <-> sas), dossiers du sas (réordonnés ou planifiés).
let dragId = null; // tâche en cours de déplacement
let dragGroup = null; // conteneur client en cours de déplacement : { day, key }
let dragFolder = null; // projet (dossier du sas) en cours de déplacement
let dragTaskGroup = null; // groupe de tâches du sas en cours de déplacement (Lot 41) : déposé sur un jour, il crée une séance
let dropAt = 0; // position d'insertion calculée au survol
const board = $('#planning-view');
const indicator = Object.assign(document.createElement('div'), { className: 'drop-indicator h-0.5 -my-1 rounded-full bg-slate-900 pointer-events-none' });

board.addEventListener('dragstart', (e) => {
  const tg = e.target.closest('.taskgroup');
  const card = !tg && e.target.closest('.card');
  const group = !tg && !card && e.target.closest('.client-group');
  const folder = !tg && !card && !group && e.target.closest('.folder');
  if (!tg && !card && !group && !folder) return;
  if (tg) dragTaskGroup = tg.dataset.taskgroup;
  else if (card) dragId = card.dataset.id;
  else if (group) dragGroup = { day: group.closest('.col, #week-zone').dataset.day, key: group.dataset.group };
  else dragFolder = folder.dataset.folder;
  weekZoneDragging = true; // la zone « Cette semaine » se déplie pour recevoir le dépôt (après le démarrage du glissement)
  setTimeout(syncWeekZone, 0);
  e.stopPropagation();
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragTaskGroup || dragId || dragGroup?.key || dragFolder);
  const el = tg || card || group || folder;
  requestAnimationFrame(() => el.classList.add('dragging'));
});

function clearDrag() {
  dragId = null;
  dragGroup = null;
  dragFolder = null;
  dragTaskGroup = null;
  weekZoneDragging = false;
  syncWeekZone();
  indicator.remove();
  document.querySelectorAll('.dragging').forEach((el) => el.classList.remove('dragging'));
  document.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
}
board.addEventListener('dragend', clearDrag);

// Cible de dépôt : une colonne de jour, ou l'ensemble du sas (day = null)
const dropTarget = (e) => e.target.closest('.col, #waiting, #week-zone');

// Tâches déplacées : la tâche glissée, ou toutes celles du conteneur glissé.
const movingTasks = () => (dragGroup
  ? tasks.filter((t) => t.day_of_week === dragGroup.day && clientKey(t) === dragGroup.key)
  : tasks.filter((t) => t.id === dragId));
const movingKey = () => {
  if (dragTaskGroup) { // la séance à créer rejoint le conteneur du client du groupe
    const p = projects.find((x) => x.id === taskGroups.find((g) => g.id === dragTaskGroup)?.project_id);
    return p ? clientKey({ projects: p }) : null;
  }
  return dragGroup?.key ?? (dragId ? clientKey(tasks.find((t) => t.id === dragId)) : null);
};

// Place l'indicateur parmi les éléments d'une liste (hors élément de même clé) et mémorise l'index.
// `horizontal` : zone « Cette semaine », dont les conteneurs sont côte à côte (position en x, trait vertical).
function placeIndicator(list, items, pos, horizontal = false) {
  const mids = items.map((el) => { const r = el.getBoundingClientRect(); return horizontal ? r.left + r.width / 2 : r.top + r.height / 2; });
  indicator.className = horizontal
    ? 'drop-indicator w-0.5 -mx-1 self-stretch min-h-12 rounded-full bg-slate-900 pointer-events-none'
    : 'drop-indicator h-0.5 -my-1 rounded-full bg-slate-900 pointer-events-none';
  dropAt = dropIndex(mids, pos);
  const before = items[dropAt];
  if (before) list.insertBefore(indicator, before); else list.append(indicator);
}

const sasReorderable = () => sasView === 'project' && !sasQuery.trim();

board.addEventListener('dragover', (e) => {
  const zone = dropTarget(e);
  if (!zone || !(dragId || dragGroup || dragFolder || dragTaskGroup)) return;
  const day = zone.dataset.day;
  if (dragFolder && !day && !sasReorderable()) return; // vue par client ou recherche : pas de réordonnancement
  if (dragTaskGroup && !day) return; // un groupe ne se dépose que sur un jour ou « Cette semaine »
  e.preventDefault();
  document.querySelectorAll('.drag-over').forEach((el) => el !== zone && el.classList.remove('drag-over'));
  zone.classList.add('drag-over');
  if (day && !dragFolder) {
    const key = movingKey();
    const list = zone.querySelector('[data-groups]');
    const horizontal = day === WEEK;
    placeIndicator(list, [...list.children].filter((el) => el.dataset.group && el.dataset.group !== key), horizontal ? e.clientX : e.clientY, horizontal);
  } else if (!day && dragFolder) {
    const list = $('#waiting-list');
    placeIndicator(list, [...list.querySelectorAll('.folder')].filter((el) => el.dataset.folder !== dragFolder), e.clientY);
  } else {
    indicator.remove();
  }
});

board.addEventListener('drop', (e) => {
  const zone = dropTarget(e);
  if (!zone || !(dragId || dragGroup || dragFolder || dragTaskGroup)) return;
  e.preventDefault();
  const day = zone.dataset.day ?? null;
  const at = dropAt;
  if (dragTaskGroup) {
    const id = dragTaskGroup;
    clearDrag();
    return day ? addSession(id, day, at) : render();
  }
  if (dragFolder) {
    const id = dragFolder;
    clearDrag();
    return day ? dropFolder(id, day) : reorderFolder(id, at);
  }
  const moving = movingTasks();
  const fromGroup = !!dragGroup;
  clearDrag();
  if (!moving.length) return render();
  if (!day) return toSas(moving);
  // Une ligne d'un conteneur lâchée dans son propre jour : rien à faire (l'ordre se règle par conteneur).
  const t = moving[0];
  if (!fromGroup && t.day_of_week === day && tasks.filter((x) => x.day_of_week === day && clientKey(x) === clientKey(t)).length > 1) return render();
  placeInDay(moving, day, at);
});

// Place des tâches (une, ou tout un conteneur) dans un jour, leur conteneur à la position `at` ;
// renumérote les conteneurs de ce jour (group_rank 1..n). Les conteneurs entièrement cochés restent en bas (Lot 27).
function placeInDay(moving, day, at) {
  const key = clientKey(moving[0]);
  const prev = moving.map((t) => ({ t, day: t.day_of_week }));
  const ranks = tasks.map((t) => ({ t, rank: t.group_rank ?? null }));
  moving.forEach((t) => { t.day_of_week = day; });
  const groups = groupDay(tasks.filter((t) => t.day_of_week === day), labels);
  const order = doneLast(placeAt(groups.map((g) => g.key), key, at).map((k) => groups.find((g) => g.key === k)));
  const patches = rankPatches(order);
  patches.forEach((p) => p.ids.forEach((id) => { tasks.find((t) => t.id === id).group_rank = p.rank; }));
  const changedDay = prev.filter((x) => x.day !== day).map((x) => x.t.id);
  render();
  run(async () => {
    if (changedDay.length) await api('tasks', `?id=in.(${changedDay.join(',')})`, { method: 'PATCH', body: { day_of_week: day } });
    for (const p of patches) await api('tasks', `?id=in.(${p.ids.join(',')})`, { method: 'PATCH', body: { group_rank: p.rank } });
  }, () => {
    prev.forEach((x) => { x.t.day_of_week = x.day; });
    ranks.forEach((x) => { x.t.group_rank = x.rank; });
  });
}

// Groupe du sas lâché sur un jour (Lot 41) : nouvelle séance non cochée, à la position du dépôt ; le groupe reste dans le sas.
function addSession(groupId, day, at) {
  const g = taskGroups.find((x) => x.id === groupId);
  const p = g && projects.find((x) => x.id === g.project_id);
  if (!p) return render();
  const row = sessionRow(g, p, groupSessions(g.id, tasks, history), day);
  run(async () => {
    const [created] = await groupCall(() => db.insert(row));
    tasks.push(created);
    placeInDay([created], day, at);
    toast(`Séance « ${g.name} » ajoutée ${day === WEEK ? 'à cette semaine' : `le ${day.toLowerCase()}`}`, 'success', {
      label: 'Annuler',
      run: () => {
        tasks = tasks.filter((t) => t.id !== created.id);
        render();
        run(() => db.remove(created.id), () => { tasks.push(created); });
      },
    });
  });
}

// Tâches (ou conteneur) lâchées sur le sas : rangées dans le dossier de leur projet.
function toSas(moving) {
  const prev = moving.map((t) => ({ t, day: t.day_of_week }));
  const ids = moving.filter((t) => t.day_of_week).map((t) => t.id);
  if (!ids.length) return render();
  moving.forEach((t) => { t.day_of_week = null; });
  render();
  run(() => api('tasks', `?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { day_of_week: null } }),
    () => prev.forEach((x) => { x.t.day_of_week = x.day; }));
}

// Dossier du sas lâché dans le sas : nouvelle position, renumérotation des dossiers (sas_position 1..n).
function reorderFolder(projectId, at) {
  const ordered = sortFolders(waitingProjects(projects, tasks, taskGroups));
  const keys = placeAt(ordered.map((p) => p.id), projectId, at);
  const next = keys.map((id) => ordered.find((p) => p.id === id));
  const patches = folderPatches(next);
  if (!patches.length) return render();
  const prev = next.map((p) => ({ p, pos: p.sas_position ?? null }));
  patches.forEach((x) => { projects.find((p) => p.id === x.id).sas_position = x.sas_position; });
  render();
  run(async () => {
    for (const x of patches) await api('projects', `?id=eq.${x.id}`, { method: 'PATCH', body: { sas_position: x.sas_position } });
  }, () => prev.forEach((x) => { x.p.sas_position = x.pos; }));
}

// Dépôt d'un projet du sas sur un jour : toutes ses tâches rangées sont planifiées ce jour-là.
function dropFolder(projectId, day) {
  dragFolder = null;
  if (!day) return render();
  const parked = tasks.filter((t) => t.project_id === projectId && !t.day_of_week);
  if (!parked.length) {
    // Dossier vide : on prépare l'ajout d'une tâche pour ce projet, sur ce jour.
    prefillAdd(projects.find((x) => x.id === projectId), day);
    toast(`Aucune tâche rangée : ajoute-en une pour ${day === WEEK ? 'cette semaine' : day}`);
    return render();
  }
  parked.forEach((t) => { t.day_of_week = day; t.group_rank = null; });
  render();
  run(
    () => api('tasks', `?project_id=eq.${projectId}&day_of_week=is.null`, { method: 'PATCH', body: { day_of_week: day, group_rank: null } }),
    () => parked.forEach((t) => { t.day_of_week = null; })
  );
}

function prefillAdd(project, day) {
  const f = $('#add-form');
  f.client_name.value = project.clients.name;
  f.project_name.value = project.name;
  if (day) f.day_of_week.value = day;
  syncProjectEstimate(f);
  syncAddGroups(f);
  f.task_name.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Nouvelle semaine
// Archive les tâches terminées (sauf `keepIds`, gardées dans le planning) ; les autres tâches planifiées prennent
// le jour de `assign` (id -> jour), ou repartent dans le sas sans jour. Les occurrences hebdomadaires non terminées
// restent sur leur jour. La semaine n'est enregistrée (instantané + rattachement des tâches) que si au moins une
// tâche est archivée.
const weeklyStayIds = () => tasks.filter((t) => !t.is_completed && t.day_of_week && activeSeriesOf(t)?.frequency === 'weekly').map((t) => t.id);

function startNewWeek(keepIds = [], assign = {}) {
  const now = new Date();
  const archivedAt = now.toISOString();
  const waitingConsigned = consignedPending(history); // consignées depuis la dernière clôture : comptées dans cette semaine
  const stats = weekSnapshot(tasks, keepIds, waitingConsigned);
  const stayIds = weeklyStayIds();
  const next = newWeek(tasks, history, archivedAt, keepIds, stayIds, assign);
  const due = dueOccurrences(recurrences, next.tasks, comingMonday(now)).map(occurrenceRow).filter(Boolean);
  const keep = keepIds.length ? `&id=not.in.(${keepIds.join(',')})` : '';
  const snapshot = { tasks, history, weeks };
  // Tâches qui changent de jour, regroupées par jour d'arrivée (null : le sas).
  const before = new Map(tasks.map((t) => [t.id, t.day_of_week]));
  const arrivals = new Map();
  next.tasks.filter((t) => before.has(t.id) && before.get(t.id) !== t.day_of_week).forEach((t) => {
    arrivals.set(t.day_of_week, [...(arrivals.get(t.day_of_week) ?? []), t.id]);
  });
  // Conteneurs renumérotés dans chaque jour qui reçoit des tâches, selon leur ordre d'origine.
  const rankChanges = weekRankPatches(tasks, next.tasks, labels);
  ({ tasks, history } = next);
  rankChanges.forEach((p) => p.ids.forEach((id) => { tasks.find((t) => t.id === id).group_rank = p.rank; }));
  render();
  let week = null;
  run(
    async () => {
      if (next.finished || waitingConsigned.length) {
        [week] = await api('weeks', '', { method: 'POST', body: { closed_at: archivedAt, ...stats }, prefer: 'return=representation' });
        try {
          await api('tasks', `?is_completed=eq.true&archived_at=is.null${keep}`, { method: 'PATCH', body: { archived_at: archivedAt, week_id: week.id } });
          if (waitingConsigned.length) await api('tasks', '?consigned_at=not.is.null&week_id=is.null', { method: 'PATCH', body: { week_id: week.id } });
        } catch (ex) { // tâches non archivées : la semaine enregistrée n'a plus lieu d'être
          await api('weeks', `?id=eq.${week.id}`, { method: 'DELETE' }).catch(() => {});
          throw ex;
        }
        weeks = [week, ...weeks];
        history.forEach((t) => { if (t.archived_at === archivedAt) t.week_id = week.id; });
        waitingConsigned.forEach((t) => { t.week_id = week.id; });
        render();
      }
      for (const [day, ids] of arrivals) {
        await api('tasks', `?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { day_of_week: day } });
      }
      for (const p of rankChanges) await api('tasks', `?id=in.(${p.ids.join(',')})`, { method: 'PATCH', body: { group_rank: p.rank } });
      if (due.length) {
        const created = await db.insert(due);
        tasks = tasks.concat(created);
        render();
      }
      const notes = [
        keepIds.length && `${keepIds.length} tâche${keepIds.length > 1 ? 's' : ''} gardée${keepIds.length > 1 ? 's' : ''} dans le planning`,
        due.length && `${due.length} tâche${due.length > 1 ? 's' : ''} récurrente${due.length > 1 ? 's' : ''} ajoutée${due.length > 1 ? 's' : ''}`,
      ].filter(Boolean);
      if (notes.length) toast(notes.join(' · '));
    },
    () => { ({ tasks, history, weeks } = snapshot); }
  );
}

const weekDialog = $('#week-dialog');
const carryDialog = $('#carry-dialog');
const carryForm = $('#carry-form');
let weekPending = [];

// Choix du jour des tâches restantes (Lot 25) : rien n'est archivé avant la validation de cet écran.
// Sans tâche à répartir, la nouvelle semaine démarre directement.
function chooseCarryDays(keepIds = []) {
  const carry = carryOver(tasks, keepIds, weeklyStayIds());
  if (!carry.length) return startNewWeek(keepIds);
  const sorted = [...carry].sort((a, b) => dayOrder(a.day_of_week) - dayOrder(b.day_of_week));
  const options = (current) => DAYS.map((d) => `<option value="${d}"${d === current ? ' selected' : ''}>${d}</option>`).join('')
    + `<option value="${WEEK}"${current === WEEK ? ' selected' : ''}>Semaine (sans jour)</option>`
    + '<option value="">Sas d’attente</option>';
  $('#carry-list').innerHTML = sorted.map((t) => `
    <li class="flex items-center gap-2 px-3 py-2 text-sm">
      <span class="min-w-0 flex-1"><span class="block truncate font-medium">${esc(t.task_name)}${t.is_completed ? ' <span class="text-xs font-normal text-slate-500">(terminée)</span>' : ''}</span>
        <span class="block truncate text-xs text-slate-500">${esc(taskClient(t))} · ${esc(taskProject(t))}</span></span>
      <select data-carry="${esc(t.id)}" aria-label="Jour de « ${esc(t.task_name)} »"
        class="shrink-0 text-sm rounded-lg border border-slate-200 bg-white px-2 py-1.5">${options(t.day_of_week)}</select>
    </li>`).join('');
  carryDialog.dataset.keep = keepIds.join(',');
  updateCarrySummary();
  carryDialog.showModal();
}

function carryChoices() {
  return Object.fromEntries([...carryForm.querySelectorAll('select[data-carry]')].map((s) => [s.dataset.carry, s.value || null]));
}

function updateCarrySummary() {
  const days = Object.values(carryChoices());
  const sas = days.filter((d) => !d).length;
  const zone = days.filter((d) => d === WEEK).length;
  const parts = [
    sas && `${sas} tâche${sas > 1 ? 's' : ''} retourn${sas > 1 ? 'ent' : 'e'} dans le sas d’attente`,
    zone && `${zone} tâche${zone > 1 ? 's' : ''} v${zone > 1 ? 'ont' : 'a'} dans « Cette semaine »`,
  ].filter(Boolean);
  $('#carry-summary').textContent = parts.length ? `${parts.join(' ; ')}.` : 'Toutes les tâches restent planifiées sur un jour.';
}

carryForm.addEventListener('change', updateCarrySummary);
carryForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const keepIds = carryDialog.dataset.keep ? carryDialog.dataset.keep.split(',') : [];
  const assign = carryChoices();
  carryDialog.close();
  startNewWeek(keepIds, assign);
});
$('#carry-cancel').addEventListener('click', () => carryDialog.close());
carryDialog.addEventListener('click', (e) => { if (e.target === carryDialog) carryDialog.close(); });

$('#new-week').addEventListener('click', () => {
  weekPending = finishedWithPending(tasks, comments);
  const finished = tasks.filter((t) => t.is_completed).length;
  const consigned = consignedPending(history).length;
  const s = (n) => (n > 1 ? 's' : '');
  if (!weekPending.length) {
    const recorded = finished || consigned;
    const parts = [finished && `archiver ${plural(finished, 'tâche')} terminée${s(finished)}`,
      consigned && `compter ${plural(consigned, 'tâche')} déjà consignée${s(consigned)}`].filter(Boolean);
    const rest = carryOver(tasks, [], weeklyStayIds()).length;
    const restText = rest ? `choisir un jour pour ${plural(rest, 'tâche')} restante${s(rest)}` : '';
    const question = recorded
      ? `Nouvelle semaine : ${parts.join(' et ')}, enregistrer la semaine dans l’historique${restText ? ` puis ${restText}` : ''} ?`
      : `Aucune tâche terminée : rien à archiver, aucune semaine ne sera enregistrée.${restText ? ` Tu vas pouvoir ${restText}.` : ''} Continuer ?`;
    askConfirm({ title: 'Nouvelle semaine', message: question, confirmLabel: recorded ? 'Archiver et continuer' : 'Continuer' })
      .then((ok) => { if (ok) chooseCarryDays(); });
    return;
  }
  $('#week-pending').innerHTML = weekPending.map(({ task: t, count }) => `
    <li class="flex items-center gap-2 px-3 py-2 text-sm">
      <span class="min-w-0 flex-1"><span class="block truncate font-medium">${esc(t.task_name)}</span>
        <span class="block truncate text-xs text-slate-500">${esc(taskClient(t))} · ${esc(taskProject(t))}</span></span>
      <span class="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium bg-amber-100 text-amber-800 rounded px-1.5 py-0.5 tabular-nums">${BUBBLE}${count}</span>
    </li>`).join('');
  const others = finished - weekPending.length;
  $('#week-summary').textContent = `${finished} tâche${s(finished)} terminée${s(finished)} au total`
    + (others > 1 ? ` : les ${others} autres seront archivées dans tous les cas.`
      : others ? ' : l’autre sera archivée dans tous les cas.' : '.')
    + (consigned ? ` ${plural(consigned, 'tâche')} déjà consignée${s(consigned)} ${consigned > 1 ? 'seront aussi comptées' : 'sera aussi comptée'} dans la semaine.` : '');
  $('#week-keep').title = weekPending.length > 1 ? 'Garder ces tâches dans le planning cette semaine' : 'Garder cette tâche dans le planning cette semaine';
  weekDialog.showModal();
});

weekDialog.addEventListener('click', (e) => { if (e.target === weekDialog) weekDialog.close(); });
$('#week-cancel').addEventListener('click', () => weekDialog.close());
$('#week-archive').addEventListener('click', () => { weekDialog.close(); chooseCarryDays(); });
$('#week-keep').addEventListener('click', () => { weekDialog.close(); chooseCarryDays(weekPending.map((x) => x.task.id)); });

$('#toggle-links').addEventListener('click', () => {
  showLinks = !showLinks;
  try { localStorage.setItem(LINKS_KEY, showLinks ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  render();
});

// Import JSON
$('#import-json').addEventListener('click', () => $('#import-file').click());

$('#import-file').addEventListener('change', async (e) => {
  const input = e.target;
  const file = input.files[0];
  if (!file) return;
  try {
    showError('');
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw new Error('Fichier invalide : ce n’est pas du JSON valide.');
    }
    const list = Array.isArray(data) ? data : [data];
    if (!list.length) throw new Error('Le fichier ne contient aucune tâche.');
    const rows = list.map(normalizeTask);
    for (const row of rows) {
      const project = await ensureProject(row.client_name, row.project_name);
      row.project_id = project.id;
      row.client_name = project.clients.name;
      row.project_name = project.name;
    }
    const created = await db.insert(rows);
    tasks = await db.list().catch(() => tasks.concat(created));
    render();
    toast(`${created.length} tâche${created.length > 1 ? 's' : ''} importée${created.length > 1 ? 's' : ''}`);
  } catch (err) {
    console.error(err);
    const offline = err instanceof TypeError;
    toast(offline ? 'Erreur réseau : import impossible, réessaie.' : err.message, 'error');
  } finally {
    input.value = ''; // permet de ré-importer le même fichier
  }
});

// Édition d'une tâche (<dialog> natif : focus piégé, Échap, aria-modal gérés par le navigateur)
const editDialog = $('#edit-dialog');
const editForm = $('#edit-form');

function openEdit(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  editForm.dataset.id = id;
  editForm.client_name.value = taskClient(t);
  editForm.project_name.value = taskProject(t);
  editForm.task_name.value = t.task_name;
  editForm.estimated_hours.value = t.estimated_hours;
  editForm.actual_hours.value = t.actual_hours ?? '';
  const choices = groupChoices(taskGroups, t.project_id, t.task_group_id);
  editForm.task_group_id.innerHTML = '<option value="">Aucun groupe</option>'
    + choices.map((g) => `<option value="${g.id}">${esc(g.name)}${g.closed_at ? ' (clos)' : ''}</option>`).join('');
  editForm.task_group_id.value = t.task_group_id ?? '';
  editForm.querySelector('[data-group-field]').classList.toggle('hidden', !choices.length);
  editForm.day_of_week.value = t.day_of_week ?? '';
  editForm.start_time.value = t.start_time ?? '';
  editForm.meeting_url.value = t.meeting_url ?? '';
  renderLabelPicker(editForm, t.label_ids ?? []);
  const series = activeSeriesOf(t);
  editForm.recurrence.value = series?.frequency ?? '';
  editForm.monthly_rank.value = String(series?.monthly_rank ?? 1);
  editForm.apply_series.checked = true;
  editForm.querySelector('[data-apply-series]').classList.toggle('hidden', !series);
  syncRecurrenceFields(editForm, { prefill: !series });
  $('#edit-error').classList.add('hidden');
  editDialog.showModal();
  editForm.task_name.focus();
}

editDialog.addEventListener('click', (e) => { if (e.target === editDialog) editDialog.close(); });
$('#edit-delete').addEventListener('click', async () => {
  editDialog.close();
  const deleted = await deleteTaskForever(editForm.dataset.id);
  if (!deleted) editDialog.showModal(); // annulation : on revient à l'édition
});
$('#edit-cancel').addEventListener('click', () => editDialog.close());

editForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#edit-error');
  err.classList.add('hidden');
  try {
    // Sans étiquette « réunion », l'heure et le lien déjà saisis sont conservés (masqués).
    const meeting = meetingInput(f);
    const rule = recurrenceInput(f);
    const t = tasks.find((x) => x.id === f.dataset.id);
    const project = await ensureProject(f.client_name.value, f.project_name.value);
    const fields = {
      label_ids: formLabels(f),
      ...(meeting || {}),
      project_id: project.id,
      client_name: project.clients.name,
      project_name: project.name,
      task_name: f.task_name.value.trim(),
      estimated_hours: parseFloat(f.estimated_hours.value) || 0,
      actual_hours: parseOptionalHours(f.actual_hours.value),
      day_of_week: f.day_of_week.value || null,
      ...((f.day_of_week.value || null) !== t.day_of_week ? { group_rank: null } : {}),
    };
    // Groupe (Lot 40) : envoyé seulement s'il change ; un groupe d'un autre projet est retiré si le projet change.
    const group = taskGroups.find((g) => g.id === f.task_group_id.value);
    const groupId = group && group.project_id === project.id ? group.id : null;
    if (groupId !== (t.task_group_id ?? null)) fields.task_group_id = groupId;
    // Modèle de série = la tâche telle qu'enregistrée (heure et lien conservés s'ils sont masqués).
    const template = {
      project_id: fields.project_id,
      task_name: fields.task_name,
      estimated_hours: fields.estimated_hours,
      label_ids: fields.label_ids,
      start_time: fields.start_time ?? t.start_time ?? null,
      meeting_url: fields.meeting_url ?? t.meeting_url ?? null,
    };
    const series = activeSeriesOf(t);
    if (!series && rule) {
      fields.recurrence_id = (await createSeries(rule, template)).id;
    } else if (series && !rule) { // « Aucune » : la répétition s'arrête, l'occurrence reste
      await api('recurrences', `?id=eq.${series.id}`, { method: 'PATCH', body: { active: false } });
      series.active = false;
    } else if (series && rule) {
      const patch = f.apply_series.checked
        ? { ...rule, ...template }
        : { frequency: rule.frequency, monthly_rank: rule.monthly_rank };
      await api('recurrences', `?id=eq.${series.id}`, { method: 'PATCH', body: patch });
      Object.assign(series, patch);
    }
    const updated = await groupCall(() => db.updateFull(f.dataset.id, fields));
    tasks = tasks.map((x) => (x.id === updated.id ? updated : x));
    editDialog.close();
    render();
    toast('Tâche modifiée');
  } catch (ex) {
    console.error(ex);
    err.textContent = ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message;
    err.classList.remove('hidden');
  }
});

// Sas d'attente
$('#waiting').addEventListener('click', (e) => {
  if (openResult(e.target)) return;
  const moreId = e.target.closest('[data-sas-more]')?.dataset.sasMore;
  if (moreId) {
    if (sasExpanded.has(moreId)) sasExpanded.delete(moreId); else sasExpanded.add(moreId);
    return renderWaiting();
  }
  const closeId = e.target.closest('[data-close-group]')?.dataset.closeGroup;
  if (closeId) return closeTaskGroup(closeId);
  const openId = e.target.closest('[data-open]')?.dataset.open;
  const finishId = e.target.closest('[data-finish]')?.dataset.finish;
  if (openId) {
    goProject(openId);
  } else if (finishId) {
    finishProject(finishId);
  }
});

// Clore un groupe (Lot 41) : il quitte le sas. Des séances encore à faire : confirmation, elles restent en place.
async function closeTaskGroup(id) {
  const g = taskGroups.find((x) => x.id === id);
  if (!g || g.closed_at) return;
  const pending = pendingSessions(id, tasks);
  if (pending.length) {
    const where = (t) => `« ${t.task_name} »${t.day_of_week ? ` (${dayLabel(t.day_of_week)})` : ' (sas)'}`;
    const ok = await askConfirm({
      title: `Clore le groupe « ${g.name} » ?`,
      message: `${pending.length > 1 ? `${pending.length} séances ne sont pas encore cochées` : 'Une séance n’est pas encore cochée'} : ${pending.map(where).join(', ')}.`
        + `\n${pending.length > 1 ? 'Elles restent' : 'Elle reste'} dans le planning, toujours rattachée${pending.length > 1 ? 's' : ''} au groupe clos.`,
      confirmLabel: 'Clore le groupe',
    });
    if (!ok) return;
  }
  setGroupClosed(g, new Date().toISOString(), `Groupe « ${g.name} » clos`);
}

// Ouvre ou clôt un groupe (closedAt = null : rouvert), avec « Annuler » dans la notification.
function setGroupClosed(g, closedAt, message) {
  const prev = g.closed_at ?? null;
  g.closed_at = closedAt;
  render();
  run(async () => {
    await groupCall(() => api('task_groups', `?id=eq.${g.id}`, { method: 'PATCH', body: { closed_at: closedAt } }));
    toast(message, 'success', { label: 'Annuler', run: () => setGroupClosed(g, prev, prev ? `Groupe « ${g.name} » clos` : `Groupe « ${g.name} » rouvert`) });
  }, () => { g.closed_at = prev; });
}

// Archivage d'un projet depuis le sas, après confirmation. Ses groupes ouverts sont clos d'office (Lot 41).
async function finishProject(finishId) {
  const p = projects.find((x) => x.id === finishId);
  const n = parkedTasks(tasks, finishId).length;
  const closing = groupsToClose(taskGroups, finishId);
  const ok = await askConfirm({
    title: `Archiver le projet « ${p.name} » ?`,
    message: 'Il quitte le sas et rejoint l’onglet Archives, d’où tu pourras le rouvrir.'
      + (n > 1 ? `\nSes ${n} tâches rangées resteront rattachées au projet.`
        : n ? '\nSa tâche rangée restera rattachée au projet.' : '')
      + (closing.length > 1 ? `\nSes ${closing.length} groupes ouverts seront clos.`
        : closing.length ? `\nSon groupe « ${closing[0].name} » sera clos.` : ''),
    confirmLabel: 'Archiver le projet',
  });
  if (!ok) return;
  const prev = p.status;
  const closedAt = new Date().toISOString();
  p.status = 'termine';
  closing.forEach((g) => { g.closed_at = closedAt; });
  render();
  run(async () => {
    await api('projects', `?id=eq.${finishId}`, { method: 'PATCH', body: { status: 'termine' } });
    if (closing.length) await groupCall(() => api('task_groups', `?project_id=eq.${finishId}&closed_at=is.null`, { method: 'PATCH', body: { closed_at: closedAt } }));
  }, () => { p.status = prev; closing.forEach((g) => { g.closed_at = null; }); });
}

// Détail d'un projet : tâches rattachées, temps total, édition du nom
const projectDialog = $('#project-dialog');
const projectEditForm = $('#project-edit-form');

function goProject(id) { location.hash = `#projets/${id}`; }

// Édition rapide : nom, année, type, estimé, devis et liens d'accès rapide.
function editProject(id) {
  const p = projects.find((x) => x.id === id);
  if (!p) return;
  projectEditForm.dataset.id = id;
  projectEditForm.project_name.value = p.name;
  projectEditForm.year.value = p.year ?? '';
  projectEditForm.type.value = p.type ?? '';
  projectEditForm.estimated_hours.value = p.estimated_hours ?? '';
  fillTypeList();
  projectEditForm.quote_label.value = p.quote_label ?? '';
  projectEditForm.quote_url.value = p.quote_url ?? '';
  $('#project-error').classList.add('hidden');
  $('#project-client').textContent = p.clients.name;
  $('#project-view').classList.toggle('hidden', currentRoute() === 'projets' && routeParam(location.hash) === id); // déjà sur la fiche
  renderProjectLinks(p);
  if (!projectDialog.open) projectDialog.showModal();
}

// Heures prévues d'une tâche, suivies du temps passé s'il diffère (ambre au-delà du prévu).
const hoursHTML = (t) => `<span class="shrink-0 text-xs font-medium tabular-nums">${fmtH(t.estimated_hours)}${t.actual_hours != null && +t.actual_hours !== +t.estimated_hours
  ? ` <span class="${+t.actual_hours > +t.estimated_hours ? 'text-amber-700' : 'text-slate-500'}" title="Temps passé" data-lot="Lot 22">→ ${fmtH(t.actual_hours)}</span>` : ''}</span>`;

projectDialog.addEventListener('click', (e) => { if (e.target === projectDialog) projectDialog.close(); });
$('#project-close').addEventListener('click', () => projectDialog.close());
$('#project-view').addEventListener('click', () => {
  const id = projectEditForm.dataset.id;
  projectDialog.close();
  goProject(id);
});

// ---------- Page projet (#projets/<id>) ----------
const PAST_VISIBLE = 5;
let ppFor = ''; // projet affiché : en changer replie l'historique
let ppShowPast = false;
let ppShowClosedGroups = false; // groupes clos de la page projet dépliés (Lot 42)
const currentProjectId = () => (currentRoute() === 'projets' ? routeParam(location.hash) : '');

function ppTaskHTML(t, detail) {
  const list = taskComments(t.id);
  const done = t.is_completed;
  return `
    <li class="py-2 border-t border-slate-100 first:border-0">
      <div class="flex items-start gap-2.5">
        <input type="checkbox" class="chk mt-0.5" ${done ? 'checked' : ''} disabled aria-label="${done ? 'Terminée' : 'À faire'}" title="Se coche dans le Planning" />
        <span class="min-w-0 flex-1">
          <span class="block text-sm ${done ? 'text-slate-400 line-through' : ''}">${esc(t.task_name)}</span>
          ${labelChipsHTML(t) ? `<span class="mt-0.5 flex flex-wrap gap-1">${labelChipsHTML(t)}</span>` : ''}
          <span class="block text-xs text-slate-500">${esc(detail)}</span>
        </span>
        ${hoursHTML(t)}
      </div>
      ${list.length ? `<ul class="mt-1 pl-[26px] space-y-1" data-lot="Lot 20">${list.map(commentHTML).join('')}</ul>` : ''}
    </li>`;
}

function ppGroupHTML(title, count, note, items, footer = '') {
  return `
    <section>
      <h4 class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">${title}
        <span class="font-medium text-slate-400 tabular-nums">${count}</span>
        ${note ? `<span class="font-normal normal-case tracking-normal text-slate-400">${note}</span>` : ''}</h4>
      <ul class="mt-1">${items.join('')}</ul>${footer}
    </section>`;
}

function renderProjectPage() {
  const onPage = currentRoute() === 'projets';
  const p = projects.find((x) => x.id === currentProjectId());
  $('#project-page').classList.toggle('hidden', !p);
  $('#pp-missing').classList.toggle('hidden', !(onPage && !p && projects.length));
  if (!p) return;
  if (ppFor !== p.id) { ppFor = p.id; ppShowPast = false; ppShowClosedGroups = false; }
  const o = projectOverview(p, tasks, history);
  const done = p.status === 'termine';

  $('#pp-back').href = `#clients/${p.client_id}`;
  $('#pp-back').textContent = `← ${p.clients.name}`;
  $('#pp-title').textContent = p.name;
  const status = $('#pp-status');
  status.textContent = done ? 'Terminé' : o.over ? 'Estimé dépassé' : 'En cours';
  status.className = `text-[11px] font-medium rounded px-1.5 py-0.5 ${done ? 'bg-slate-100 text-slate-600' : o.over ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`;
  $('#pp-meta').textContent = [p.clients.name, p.type, p.year].filter(Boolean).join(' · ');
  const ls = linksOf(p, links);
  $('#pp-links').innerHTML = ls.map(clientLinkChip).join('');
  $('#pp-archive').textContent = done ? 'Rouvrir' : 'Archiver';

  $('#pp-stats').innerHTML = [
    statTile('Tâches', String(o.count), o.count ? `${o.todo} à faire · ${plural(o.done, 'terminée')}` : 'aucune tâche'),
    statTile('Planifié', fmtH(o.planned), o.count ? `réparti sur ${plural(o.count, 'tâche')}` : 'rien de planifié'),
    statTile('Temps passé', fmtH(o.spent), o.estimated !== null ? `sur ${fmtH(o.estimated)} estimées · ${Math.round((o.spent / o.estimated) * 100)} %` : 'aucun estimé renseigné',
      { bar: o.estimated !== null ? o.pct : null }),
    o.estimated === null ? statTile('Reste sur l’estimé', '—', 'aucun estimé renseigné')
      : o.over ? statTile('Estimé dépassé', `+${fmtH(o.excess)}`, 'au-delà de l’estimé', { alert: true })
        : statTile('Reste sur l’estimé', fmtH(o.remaining), 'estimé − temps passé'),
  ].join('');

  $('#pp-count').textContent = o.count;
  const g = o.groups;
  const past = ppShowPast ? g.past : g.past.slice(0, PAST_VISIBLE);
  const hidden = g.past.length - PAST_VISIBLE;
  $('#pp-tasks').innerHTML = [
    g.todo.length ? ppGroupHTML('À faire', g.todo.length, '', g.todo.map((t) => ppTaskHTML(t, dayLabel(t.day_of_week)))) : '',
    g.done.length ? ppGroupHTML('Terminées', g.done.length, 'dans le planning', g.done.map((t) => ppTaskHTML(t, dayLabel(t.day_of_week)))) : '',
    g.past.length ? ppGroupHTML('Historique', g.past.length, 'archivées', past.map((t) => ppTaskHTML(t, fmtDate(t.archived_at, SHORT_DATE))),
      hidden > 0 ? `<div class="pt-2 border-t border-slate-100"><button type="button" data-pp-past class="text-xs text-slate-500 hover:text-slate-900 px-1 py-1 transition">${ppShowPast ? 'Réduire l’historique' : `Afficher les ${hidden} autres`}</button></div>` : '') : '',
  ].join('') || '<p class="text-sm text-slate-400">Aucune tâche rattachée.</p>';

  $('#pp-quick').innerHTML = ls.map((l) => `
    <li class="flex items-center gap-2 py-1.5 border-t border-slate-100 first:border-0">
      ${clientLinkChip(l)}
      <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="min-w-0 flex-1 truncate text-xs text-slate-500 hover:text-slate-900 transition">${esc(hostOf(l.url))}</a>
      <span aria-hidden="true" class="text-xs text-slate-400">↗</span>
    </li>`).join('') || '<li class="py-1.5 text-sm text-slate-400">Aucun lien pour le moment.</li>';

  const row = (k, v) => `<div class="flex items-center justify-between gap-3 py-1"><dt class="text-xs text-slate-500">${k}</dt><dd class="min-w-0 truncate text-right text-sm font-medium">${v}</dd></div>`;
  $('#pp-info').innerHTML = [
    row('Client', `<a href="#clients/${p.client_id}" class="hover:underline">${esc(p.clients.name)}</a>`),
    row('Type', p.type ? esc(p.type) : '—'),
    row('Année', p.year ?? '—'),
    row('Temps estimé', p.estimated_hours == null ? '—' : fmtH(p.estimated_hours)),
    row('Devis', p.quote_url ? `<a href="${esc(p.quote_url)}" target="_blank" rel="noopener noreferrer" class="hover:underline">${esc(p.quote_label || 'Devis')}</a>` : '—'),
  ].join('');
  renderProjectGroups(p);
}

// ---- Groupes de la page projet (Lot 42) : ouverts, puis clos (repliés) ; clore, rouvrir, supprimer ----

function ppGroupRowHTML(g) {
  const s = groupStats(g.id, tasks, history);
  const detail = [plural(s.done, 'séance'), `${fmtH(s.hours)} passées`, s.planned && plural(s.planned, 'prévue'),
    g.closed_at && `close le ${fmtDate(g.closed_at, SHORT_DATE)}`].filter(Boolean).join(' · ');
  const btn = 'shrink-0 text-xs text-slate-500 hover:text-slate-900 px-1 py-1 rounded transition';
  return `
    <li class="flex items-center gap-2 py-1.5 border-t border-slate-100 first:border-0">
      <span class="shrink-0 ${g.closed_at ? 'text-slate-400' : 'text-indigo-600'}">${STACK_ICON}</span>
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-medium break-words ${g.closed_at ? 'text-slate-500' : ''}">${esc(g.name)}</span>
        <span class="block text-[11px] text-slate-500 tabular-nums">${detail}</span>
      </span>
      ${g.closed_at
        ? `<button type="button" class="${btn}" data-reopen-group="${g.id}" title="Rouvrir : le groupe revient dans le sas">Rouvrir</button>`
        : `<button type="button" class="${btn}" data-close-group="${g.id}" title="Clore le groupe : le travail est terminé">Clore</button>`}
      <button type="button" class="shrink-0 text-slate-300 hover:text-red-500 text-base leading-none px-1 transition" data-delete-group="${g.id}"
        title="Supprimer le groupe (ses séances sont conservées)" aria-label="Supprimer le groupe ${esc(g.name)}">×</button>
    </li>`;
}

function renderProjectGroups(p) {
  const { open, closed } = projectGroups(taskGroups, p.id);
  $('#pp-groups-section').classList.toggle('hidden', !open.length && !closed.length);
  $('#pp-groups-count').textContent = open.length + closed.length;
  $('#pp-groups').innerHTML = `
    <ul>${open.map(ppGroupRowHTML).join('') || '<li class="py-1.5 text-sm text-slate-400">Aucun groupe ouvert.</li>'}</ul>
    ${closed.length ? `
    <div class="mt-2 pt-2 border-t border-slate-100">
      <button type="button" data-pp-closed-groups class="text-xs text-slate-500 hover:text-slate-900 px-1 py-1 transition">${ppShowClosedGroups ? 'Masquer' : 'Afficher'} ${closed.length > 1 ? `les ${closed.length} groupes clos` : 'le groupe clos'}</button>
      ${ppShowClosedGroups ? `<ul class="mt-1">${closed.map(ppGroupRowHTML).join('')}</ul>` : ''}
    </div>` : ''}`;
}

// Supprimer un groupe, après confirmation : ses séances restent (planning et archives), simplement détachées.
async function deleteTaskGroup(id) {
  const g = taskGroups.find((x) => x.id === id);
  if (!g) return;
  const n = groupStats(id, tasks, history);
  const count = n.done + n.planned;
  const ok = await askConfirm({
    title: `Supprimer le groupe « ${g.name} » ?`,
    message: count
      ? `${count > 1 ? `Ses ${count} séances sont conservées` : 'Sa séance est conservée'}, avec leur temps passé : elles ne seront simplement plus regroupées.`
      : 'Il n’a aucune séance.',
    confirmLabel: 'Supprimer le groupe',
    danger: true,
  });
  if (!ok) return;
  const snapshot = { taskGroups, tasks, history };
  ({ taskGroups, tasks, history } = withoutTaskGroup(snapshot, id));
  render();
  run(async () => {
    await groupCall(() => api('task_groups', `?id=eq.${id}`, { method: 'DELETE' }));
    toast(`Groupe « ${g.name} » supprimé`);
  }, () => { ({ taskGroups, tasks, history } = snapshot); });
}

$('#pp-groups').addEventListener('click', (e) => {
  if (e.target.closest('[data-pp-closed-groups]')) { ppShowClosedGroups = !ppShowClosedGroups; return renderProjectPage(); }
  const closeId = e.target.closest('[data-close-group]')?.dataset.closeGroup;
  if (closeId) return closeTaskGroup(closeId);
  const reopenId = e.target.closest('[data-reopen-group]')?.dataset.reopenGroup;
  const g = reopenId && taskGroups.find((x) => x.id === reopenId);
  if (g) return setGroupClosed(g, null, `Groupe « ${g.name} » rouvert`);
  const deleteId = e.target.closest('[data-delete-group]')?.dataset.deleteGroup;
  if (deleteId) deleteTaskGroup(deleteId);
});

$('#pp-edit').addEventListener('click', () => editProject(currentProjectId()));
$('#pp-add-link').addEventListener('click', () => { editProject(currentProjectId()); $('#link-form').label.focus(); });
$('#pp-add').addEventListener('click', () => {
  const p = projects.find((x) => x.id === currentProjectId());
  if (!p) return;
  window.addEventListener('hashchange', () => prefillAdd(p), { once: true }); // le planning est affiché quand la saisie est préremplie
  location.hash = '#planning';
});
$('#pp-archive').addEventListener('click', () => {
  const p = projects.find((x) => x.id === currentProjectId());
  if (!p) return;
  if (p.status === 'termine') reopenProject(p.id); else finishProject(p.id);
});
$('#projets-view').addEventListener('change', (e) => {
  const id = e.target.dataset.commentToggle;
  if (id) toggleComment(id, e.target.checked);
});
$('#projets-view').addEventListener('click', (e) => {
  if (onCommentEdit(e)) return;
  if (e.target.closest('[data-pp-past]')) { ppShowPast = !ppShowPast; renderProjectPage(); }
});

// Liens d'accès rapide d'un projet (devis compris, en tête)
const linkHTML = (label, url, extra = '') => `
  <li class="flex items-center gap-2 text-sm">
    <a href="${esc(url)}" target="_blank" rel="noopener noreferrer"
       class="min-w-0 flex-1 truncate text-slate-700 underline decoration-slate-300 hover:decoration-slate-700">${esc(label)}</a>
    ${extra}
  </li>`;

function renderProjectLinks(p) {
  $('#project-links').innerHTML = linksOf(p, links).map((l) => linkHTML(l.label, l.url, l.quote
    ? '<span class="text-[11px] font-medium bg-amber-100 text-amber-800 rounded px-1.5 py-0.5">Devis</span>'
    : `<button type="button" class="text-slate-300 hover:text-red-500 text-base leading-none transition" data-delete-link="${l.id}"
             title="Supprimer le lien" aria-label="Supprimer le lien ${esc(l.label)}">×</button>`)).join('')
    || '<li class="text-sm text-slate-400">Aucun lien pour le moment.</li>';
}

$('#link-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#project-error');
  err.classList.add('hidden');
  try {
    const url = normalizeUrl(f.url.value);
    if (!url) throw new Error('Le lien est obligatoire.');
    const [created] = await api('project_links', '', {
      method: 'POST',
      body: { project_id: projectEditForm.dataset.id, label: f.label.value.trim(), url },
      prefer: 'return=representation',
    });
    links.push(created);
    f.reset();
    renderProjectLinks(projects.find((x) => x.id === projectEditForm.dataset.id));
    render();
    f.label.focus();
  } catch (ex) {
    console.error(ex);
    err.textContent = ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message;
    err.classList.remove('hidden');
  }
});

$('#project-links').addEventListener('click', async (e) => {
  const id = e.target.dataset.deleteLink;
  if (!id) return;
  const snapshot = links;
  links = links.filter((l) => l.id !== id);
  renderProjectLinks(projects.find((x) => x.id === projectEditForm.dataset.id));
  render();
  run(() => api('project_links', `?id=eq.${id}`, { method: 'DELETE' }), () => { links = snapshot; });
});

projectEditForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#project-error');
  err.classList.add('hidden');
  const p = projects.find((x) => x.id === f.dataset.id);
  const name = f.project_name.value.trim();
  try {
    if (!name) throw new Error('Le nom du projet est obligatoire.');
    if (projects.some((x) => x.id !== p.id && x.client_id === p.client_id && same(x.name, name))) {
      throw new Error('Ce client a déjà un projet portant ce nom.');
    }
    const year = parseYear(f.year.value);
    const quoteUrl = normalizeUrl(f.quote_url.value);
    const quoteLabel = f.quote_label.value.trim();
    if (quoteLabel && !quoteUrl) throw new Error('Renseigne le lien du devis.');
    const patch = { name, year, estimated_hours: parseOptionalHours(f.estimated_hours.value), type: canonicalType(f.type.value), quote_label: quoteUrl ? quoteLabel : null, quote_url: quoteUrl || null };
    await api('projects', `?id=eq.${p.id}`, { method: 'PATCH', body: patch });
    if (name !== p.name) {
      await api('tasks', `?project_id=eq.${p.id}`, { method: 'PATCH', body: { project_name: name } });
      tasks.concat(history).forEach((t) => {
        if (t.project_id !== p.id) return;
        t.project_name = name;
        if (t.projects) t.projects.name = name;
      });
    }
    Object.assign(p, patch);
    projectDialog.close();
    render();
    toast('Projet enregistré');
  } catch (ex) {
    console.error(ex);
    err.textContent = ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message;
    err.classList.remove('hidden');
  }
});

// Suppression définitive depuis les Archives (Lot 24), toujours confirmée.
const archiveState = () => ({ projects, tasks, history, comments, links, recurrences, taskGroups });
const applyArchiveState = (st) => ({ projects, tasks, history, comments, links, recurrences, taskGroups } = st);

async function deleteArchivedProject(id) {
  const p = projects.find((x) => x.id === id);
  if (!p || !canDeleteProject(p)) return;
  const parts = deletionParts(projectDeletion(archiveState(), id));
  const ok = await askConfirm({
    title: `Supprimer définitivement « ${p.name} » ?`,
    message: `Le projet de ${p.clients.name}${parts.length ? ` sera supprimé avec ${parts.join(', ')}` : ' sera supprimé'}. Cette action est irréversible.`
      + (parts.length ? '\nLes semaines déjà closes gardent leurs chiffres ; seul le détail de leurs tâches supprimées disparaît.' : ''),
    confirmLabel: 'Supprimer définitivement',
    danger: true,
  });
  if (!ok) return;
  const snapshot = archiveState();
  applyArchiveState(withoutProject(snapshot, id));
  render();
  run(
    async () => { await api('projects', `?id=eq.${id}`, { method: 'DELETE' }); toast(`Projet « ${p.name} » supprimé`); },
    () => applyArchiveState(snapshot)
  );
}

async function deleteConsignedTask(id) {
  const t = history.find((x) => x.id === id);
  if (!t) return;
  const n = taskComments(id).length;
  const ok = await askConfirm({
    title: 'Supprimer définitivement la tâche ?',
    message: `« ${t.task_name} » sera supprimée${n > 1 ? ` avec ses ${n} commentaires` : n ? ' avec son commentaire' : ''}. Cette action est irréversible.`
      + (t.week_id ? '\nLa semaine close qui la compte garde ses chiffres, mais la tâche disparaîtra de son détail.' : ''),
    confirmLabel: 'Supprimer définitivement',
    danger: true,
  });
  if (!ok) return;
  const snapshot = archiveState();
  applyArchiveState(withoutTask(snapshot, id));
  render();
  run(async () => { await db.remove(id); toast('Tâche supprimée'); }, () => applyArchiveState(snapshot));
}

// Archives : rouvrir un projet terminé (il retourne dans le sas s'il n'a pas de tâche planifiée)
function reopenProject(id) {
  const p = projects.find((x) => x.id === id);
  const prev = p.status;
  p.status = 'en_cours';
  render();
  run(() => api('projects', `?id=eq.${id}`, { method: 'PATCH', body: { status: 'en_cours' } }), () => { p.status = prev; });
}

[$('#archives-view'), $('#clients-view')].forEach((view) => view.addEventListener('click', (e) => {
  const reopen = e.target.dataset.reopen;
  if (reopen) return reopenProject(reopen);
  const unconsign = e.target.dataset.unconsign;
  if (unconsign) return unconsignTask(unconsign);
  const delProject = e.target.dataset.deleteProject;
  if (delProject) return deleteArchivedProject(delProject);
  const delConsigned = e.target.dataset.deleteConsigned;
  if (delConsigned) return deleteConsignedTask(delConsigned);
  const open = e.target.closest('[data-open-project]')?.dataset.openProject;
  if (open) goProject(open);
}));

// Création d'un projet depuis le sas : le formulaire s'ouvre au clic sur « + Projet ».
const sasForm = $('#project-form');
function toggleSasForm(open) {
  sasForm.classList.toggle('hidden', !open);
  $('#sas-new-toggle').setAttribute('aria-expanded', String(open));
  if (open) sasForm.client_name.focus(); else sasForm.reset();
}
$('#sas-new-toggle').addEventListener('click', () => toggleSasForm(sasForm.classList.contains('hidden')));
$('#sas-new-cancel').addEventListener('click', () => toggleSasForm(false));

$('#project-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  let hours;
  try { hours = parseOptionalHours(f.estimated_hours.value); } catch (ex) { toast(ex.message, 'error'); return; }
  run(async () => {
    const p = await ensureProject(f.client_name.value, f.project_name.value, hours);
    if (p.status !== 'en_cours') {
      await api('projects', `?id=eq.${p.id}`, { method: 'PATCH', body: { status: 'en_cours' } });
      p.status = 'en_cours';
    }
    // Projet déjà connu mais sans estimé : l'estimé saisi lui est attribué.
    if (hours != null && p.estimated_hours == null) {
      await api('projects', `?id=eq.${p.id}`, { method: 'PATCH', body: { estimated_hours: hours } });
      p.estimated_hours = hours;
    }
    toggleSasForm(false);
    render();
  });
});

// ---------- Historique des semaines ----------
const fmtDate = (iso, opts) => new Date(iso).toLocaleDateString('fr-FR', opts);
const LONG_DATE = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
const SHORT_DATE = { day: 'numeric', month: 'short' };
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

function renderHistory() {
  const list = weekPeriods(weeks);
  $('#weeks-count').textContent = list.length;
  $('#weeks-list').innerHTML = list.length
    ? list.map(weekHTML).join('')
    : '<p class="text-sm text-slate-400">Aucune semaine enregistrée : « Nouvelle Semaine » en crée une dès qu’une tâche terminée est archivée.</p>';
  syncHistoryMode();
}

// ---- Temps passé par projet (Lot 37) : classement des projets, répartition par client, évolution par semaine ----
// Couleurs : les six premiers clients (du plus long au plus court) gardent leur teinte dans les trois graphiques,
// les autres sont regroupés en gris. Le texte reste en encre neutre ; chaque teinte est doublée d'un libellé et d'un tableau.
const VIZ_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300'];
const VIZ_OTHER = '#94a3b8';
const vizColor = (slot) => (slot >= 0 ? VIZ_COLORS[slot] : VIZ_OTHER);
const TIME_PERIODS = [['4w', '4 semaines'], ['3m', '3 mois'], ['12m', '12 mois'], ['all', 'Tout']];
const HISTORY_MODE_KEY = 'planning_history_mode';
const TIME_PERIOD_KEY = 'planning_time_period';
const TIME_TABLE_KEY = 'planning_time_table';
let historyMode = 'weeks';
let timePeriod = '3m';
let timeTable = false;
try {
  if (localStorage.getItem(HISTORY_MODE_KEY) === 'projects') historyMode = 'projects';
  const p = localStorage.getItem(TIME_PERIOD_KEY);
  if (TIME_PERIODS.some(([id]) => id === p)) timePeriod = p;
  timeTable = localStorage.getItem(TIME_TABLE_KEY) === 'on';
} catch { /* stockage indisponible */ }
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* stockage indisponible */ } };
const pct = (share) => `${Math.round(share * 100)} %`;
const weekLabel = (w) => (w.pending ? 'Non close' : fmtDate(w.date, SHORT_DATE));

function syncHistoryMode() {
  const byProject = historyMode === 'projects';
  $('#weeks-list').classList.toggle('hidden', byProject);
  $('#time-view').classList.toggle('hidden', !byProject);
  document.querySelectorAll('[data-history-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.historyMode === historyMode)));
  if (byProject) renderTime();
}

const legendHTML = (clients) => `
  <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">${clients.map((c) => `
    <li class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm" style="background:${vizColor(c.slot)}"></span>${esc(c.client)}</li>`).join('')}
  </ul>`;

function projectBarsHTML(t) {
  const shown = t.projects.slice(0, 10);
  const rest = t.projects.slice(10);
  const max = shown[0]?.hours || 1;
  return `
    <ul class="space-y-2.5">${shown.map((p) => `
      <li class="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-sm" tabindex="0" data-tip="${esc(`${p.client} · ${p.project} : ${fmtH(p.hours)} sur ${plural(p.count, 'tâche')}`)}"
          aria-label="${esc(`${p.client} · ${p.project} : ${fmtH(p.hours)}`)}">
        <span class="min-w-0"><span class="block truncate">${esc(p.project)}</span><span class="block truncate text-xs text-slate-500">${esc(p.client)}</span></span>
        <span class="h-2 rounded-full bg-slate-100"><span class="block h-full rounded-r-[4px] rounded-l-full" style="width:${Math.max(2, Math.round((p.hours / max) * 100))}%;background:${vizColor(p.slot)}"></span></span>
        <span class="text-xs tabular-nums text-slate-600">${fmtH(p.hours)}</span>
      </li>`).join('')}
    </ul>
    ${rest.length ? `<p class="mt-3 text-xs text-slate-500">+ ${plural(rest.length, 'autre')} projet${rest.length > 1 ? 's' : ''} · ${fmtH(rest.reduce((s, p) => s + p.hours, 0))} (voir le tableau)</p>` : ''}`;
}

function donutHTML(t) {
  const r = 44;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const arcs = t.clients.map((cl) => {
    const len = cl.share * c;
    const gap = t.clients.length > 1 ? 2 : 0; // 2 px de fond entre deux parts
    const arc = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${vizColor(cl.slot)}" stroke-width="16" stroke-dasharray="${Math.max(len - gap, 0.1)} ${c}"
      stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)" data-tip="${esc(`${cl.client} : ${fmtH(cl.hours)} (${pct(cl.share)})`)}"/>`;
    offset += len;
    return arc;
  }).join('');
  return `
    <div class="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 120 120" class="h-36 w-36 shrink-0" role="img" aria-label="Répartition du temps par client">
        ${arcs}
        <text x="60" y="58" text-anchor="middle" class="fill-slate-900 text-[15px] font-semibold">${esc(fmtH(t.total))}</text>
        <text x="60" y="73" text-anchor="middle" class="fill-slate-500 text-[8px]">au total</text>
      </svg>
      <ul class="min-w-0 flex-1 space-y-1.5 text-sm">${t.clients.map((cl) => `
        <li class="flex items-center gap-2"><span class="h-2.5 w-2.5 shrink-0 rounded-sm" style="background:${vizColor(cl.slot)}"></span>
          <span class="min-w-0 flex-1 truncate">${esc(cl.client)}</span>
          <span class="text-xs tabular-nums text-slate-600">${fmtH(cl.hours)} · ${pct(cl.share)}</span></li>`).join('')}
      </ul>
    </div>`;
}

function weeksChartHTML(t) {
  const max = Math.max(...t.weeks.map((w) => w.hours), 1);
  const every = t.weeks.length > 14 ? 2 : 1; // étiquettes de dates une fois sur deux quand les barres se serrent
  return `
    <div class="relative pl-10">
      <span class="absolute left-0 top-0 text-[11px] tabular-nums text-slate-500">${esc(fmtH(max))}</span>
      <span class="absolute bottom-6 left-0 text-[11px] tabular-nums text-slate-500">0</span>
      <div class="flex h-48 items-end gap-1.5 border-b border-slate-200">${t.weeks.map((w) => `
        <div class="flex h-full min-w-0 flex-1 flex-col justify-end" tabindex="0" data-tip="${esc(`${w.pending ? 'Tâches consignées, semaine non close' : `Semaine close le ${fmtDate(w.date, SHORT_DATE)}`} : ${fmtH(w.hours)}${w.segments.length > 1 ? ' — ' + w.segments.map((s) => `${s.client} ${fmtH(s.hours)}`).join(', ') : ''}`)}"
            aria-label="${esc(`${weekLabel(w)} : ${fmtH(w.hours)}`)}">
          <div class="mx-auto flex w-full max-w-10 flex-col-reverse gap-[2px]" style="height:${Math.max(2, (w.hours / max) * 100)}%">${w.segments.map((s, i) => `
            <span class="block min-h-[2px] w-full ${i === w.segments.length - 1 ? 'rounded-t-[4px]' : ''}" style="height:${(s.hours / w.hours) * 100}%;background:${vizColor(s.slot)}"></span>`).join('')}</div>
        </div>`).join('')}
      </div>
      <div class="mt-1 flex gap-1.5">${t.weeks.map((w, i) => `
        <span class="min-w-0 flex-1 truncate text-center text-[11px] text-slate-500">${i % every === 0 ? esc(weekLabel(w)) : ''}</span>`).join('')}
      </div>
    </div>`;
}

function timeTableHTML(t) {
  const th = 'px-2 py-1.5 text-left text-xs font-semibold text-slate-500';
  const td = 'px-2 py-1.5 text-sm';
  return `
    <div class="grid gap-4 lg:grid-cols-2">
      <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm overflow-x-auto" aria-label="Temps par projet">
        <table class="w-full"><thead><tr><th class="${th}">Projet</th><th class="${th}">Client</th><th class="${th} text-right">Tâches</th><th class="${th} text-right">Heures</th><th class="${th} text-right">Part</th></tr></thead>
          <tbody class="divide-y divide-slate-100">${t.projects.map((p) => `
            <tr><td class="${td}">${esc(p.project)}</td><td class="${td} text-slate-600">${esc(p.client)}</td><td class="${td} text-right tabular-nums">${p.count}</td>
              <td class="${td} text-right tabular-nums">${fmtH(p.hours)}</td><td class="${td} text-right tabular-nums text-slate-600">${pct(p.hours / t.total)}</td></tr>`).join('')}
          </tbody></table>
      </section>
      <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm overflow-x-auto" aria-label="Temps par semaine">
        <table class="w-full"><thead><tr><th class="${th}">Semaine close le</th><th class="${th}">Détail par client</th><th class="${th} text-right">Heures</th></tr></thead>
          <tbody class="divide-y divide-slate-100">${[...t.weeks].reverse().map((w) => `
            <tr><td class="${td}">${w.pending ? 'Non close (consignées)' : esc(fmtDate(w.date, SHORT_DATE))}</td>
              <td class="${td} text-slate-600">${w.segments.map((s) => `${esc(s.client)} ${fmtH(s.hours)}`).join(' · ')}</td>
              <td class="${td} text-right tabular-nums">${fmtH(w.hours)}</td></tr>`).join('')}
          </tbody></table>
      </section>
    </div>`;
}

function renderTime() {
  const box = $('#time-view');
  if (box.classList.contains('hidden')) return;
  vizTip.classList.add('hidden'); // l'élément survolé disparaît avec le rendu
  const t = timeBreakdown(history, weeks, projects, periodStart(timePeriod), VIZ_COLORS.length);
  const clientCount = t.clients.filter((c) => c.slot >= 0).length + (t.clients.some((c) => c.slot < 0) ? 1 : 0);
  const card = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm';
  const h3 = 'mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500';
  box.innerHTML = `
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Période" class="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm font-medium">${TIME_PERIODS.map(([id, label]) => `
        <button type="button" data-time-period="${id}" aria-pressed="${id === timePeriod}"
          class="px-3 py-1 rounded-md text-slate-600 hover:text-slate-900 aria-[pressed=true]:bg-slate-900 aria-[pressed=true]:text-white transition">${label}</button>`).join('')}
      </div>
      <button type="button" data-time-table aria-pressed="${timeTable}"
        class="whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 aria-[pressed=true]:bg-slate-900 aria-[pressed=true]:text-white aria-[pressed=true]:border-slate-900 transition">Voir en tableau</button>
    </div>
    ${t.total <= 0 ? '<p class="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">Aucun temps passé enregistré sur cette période : il apparaît quand « Nouvelle Semaine » archive des tâches terminées.</p>' : `
    <p class="mb-4 text-sm text-slate-600 tabular-nums"><span class="font-semibold text-slate-900">${fmtH(t.total)}</span> passées · ${plural(t.projects.length, 'projet')} · ${plural(clientCount, 'client')} · ${plural(t.weeks.length, 'semaine')}</p>
    ${timeTable ? timeTableHTML(t) : `
    <div class="grid gap-4 lg:grid-cols-5">
      <section class="${card} lg:col-span-3"><h3 class="${h3}">Temps par projet</h3>${projectBarsHTML(t)}</section>
      <section class="${card} lg:col-span-2"><h3 class="${h3}">Répartition par client</h3>${donutHTML(t)}</section>
      <section class="${card} lg:col-span-5"><div class="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Évolution par semaine</h3>${legendHTML(t.clients)}</div>${weeksChartHTML(t)}</section>
    </div>`}`}`;
}

$('#history-mode').addEventListener('click', (e) => {
  const mode = e.target.closest('[data-history-mode]')?.dataset.historyMode;
  if (!mode) return;
  historyMode = mode;
  remember(HISTORY_MODE_KEY, mode);
  syncHistoryMode();
});
$('#time-view').addEventListener('click', (e) => {
  const period = e.target.closest('[data-time-period]')?.dataset.timePeriod;
  if (period) { timePeriod = period; remember(TIME_PERIOD_KEY, period); renderTime(); return; }
  if (e.target.closest('[data-time-table]')) { timeTable = !timeTable; remember(TIME_TABLE_KEY, timeTable ? 'on' : 'off'); renderTime(); }
});

// Infobulle des graphiques : au survol et au clavier (focus) d'un élément portant data-tip.
const vizTip = document.createElement('div');
vizTip.className = 'pointer-events-none fixed z-50 hidden max-w-xs rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg';
vizTip.setAttribute('role', 'tooltip');
document.body.append(vizTip);
const showTip = (el, x, y) => {
  vizTip.textContent = el.dataset.tip;
  vizTip.classList.remove('hidden');
  const w = vizTip.offsetWidth;
  vizTip.style.left = `${Math.min(Math.max(8, x + 12), window.innerWidth - w - 8)}px`;
  vizTip.style.top = `${y + 16 + vizTip.offsetHeight > window.innerHeight ? y - vizTip.offsetHeight - 10 : y + 16}px`;
};
$('#time-view').addEventListener('mousemove', (e) => {
  const el = e.target.closest('[data-tip]');
  if (el) showTip(el, e.clientX, e.clientY); else vizTip.classList.add('hidden');
});
$('#time-view').addEventListener('mouseleave', () => vizTip.classList.add('hidden'));
$('#time-view').addEventListener('focusin', (e) => {
  const el = e.target.closest('[data-tip]');
  if (!el) return;
  const r = el.getBoundingClientRect();
  showTip(el, r.left, r.bottom - 16);
});
$('#time-view').addEventListener('focusout', () => vizTip.classList.add('hidden'));

function weekHTML(w) {
  const done = weekTasks(history, w);
  const pending = done.reduce((n, t) => n + pendingCount(comments, t.id), 0);
  const max = Math.max(...w.by_client.map((c) => +c.hours || 0), 0);
  const carried = w.carried_count == null
    ? '<span class="text-slate-400" title="Semaine reprise de l’existant : les reports n’étaient pas encore enregistrés">Reports non connus</span>'
    : `${plural(w.carried_count, 'reportée')} · ${fmtH(w.carried_hours)}`;
  // Tâches de la semaine, groupées par client · projet
  const groups = new Map();
  done.forEach((t) => {
    const key = `${t.client_name} · ${t.project_name}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  });
  return `
    <details class="group bg-white border border-slate-200 rounded-xl shadow-sm" data-week="${w.id}" ${openWeeks.has(w.id) ? 'open' : ''}>
      <summary class="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span class="min-w-0 flex-1 basis-56">
          <span class="block text-sm font-semibold first-letter:uppercase">Semaine close le ${esc(fmtDate(w.closed_at, LONG_DATE))}</span>
          <span class="block text-xs text-slate-500">${w.from ? `Du ${esc(fmtDate(w.from, SHORT_DATE))} au ${esc(fmtDate(w.closed_at, SHORT_DATE))}` : 'Première semaine enregistrée'}</span>
        </span>
        <span class="text-xs text-slate-600 tabular-nums">${plural(w.finished_count, 'terminée')} · ${fmtH(w.finished_hours)}</span>
        <span class="text-xs text-slate-600 tabular-nums">${carried}</span>
        ${pending ? `<span class="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-100 text-amber-800 rounded px-1.5 py-0.5 tabular-nums"
          title="${plural(pending, 'commentaire')} non traité${pending > 1 ? 's' : ''}">${BUBBLE}${pending}</span>` : ''}
        <span class="text-slate-400 transition group-open:rotate-90" aria-hidden="true">›</span>
      </summary>
      <div class="border-t border-slate-100 p-4 space-y-4">
        ${w.by_client.length ? `
        <div>
          <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Temps par client</h3>
          <ul class="space-y-1.5">${w.by_client.map((c) => `
            <li class="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm">
              <span class="truncate">${esc(c.client)}</span>
              <span class="h-2 rounded-full bg-slate-100 overflow-hidden"><span class="block h-full rounded-full bg-slate-900" style="width:${max ? Math.round((+c.hours / max) * 100) : 0}%"></span></span>
              <span class="text-xs text-slate-600 tabular-nums">${plural(c.count, 'tâche')} · ${fmtH(c.hours)}</span>
            </li>`).join('')}
          </ul>
        </div>` : ''}
        <div>
          <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Tâches terminées</h3>
          ${done.length ? [...groups].sort((a, b) => a[0].localeCompare(b[0])).map(([key, list]) => `
            <p class="text-xs font-medium text-slate-500 mt-3 first:mt-0">${esc(key)}</p>
            <ul class="divide-y divide-slate-100">${list.map((t) => {
              const cs = taskComments(t.id);
              return `
              <li class="py-1.5">
                <div class="flex items-center gap-2 text-sm">
                  <span class="min-w-0 flex-1 truncate">${esc(t.task_name)}</span>
                  ${labelChipsHTML(t)}
                  ${hoursHTML(t)}
                  <button type="button" data-lot="Lot 21" data-duplicate-history="${t.id}"
                    class="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900 focus-visible:text-slate-900 transition"
                    title="Dupliquer dans le sas d’attente (semaine active)" aria-label="Dupliquer « ${esc(t.task_name)} » dans le sas d’attente">${COPY_ICON}</button>
                </div>
                ${cs.length ? `<ul class="mt-1 pl-3 space-y-1">${cs.map(commentHTML).join('')}</ul>` : ''}
              </li>`;
            }).join('')}</ul>`).join('')
          : '<p class="text-sm text-slate-400">Les tâches de cette semaine ont été supprimées.</p>'}
        </div>
      </div>
    </details>`;
}

// Garde les fiches dépliées d'un rendu à l'autre (l'évènement toggle ne remonte pas : capture).
$('#history-view').addEventListener('toggle', (e) => {
  const id = e.target.dataset?.week;
  if (!id) return;
  if (e.target.open) openWeeks.add(id); else openWeeks.delete(id);
}, true);
$('#history-view').addEventListener('change', (e) => {
  const id = e.target.dataset.commentToggle;
  if (id) toggleComment(id, e.target.checked);
});
$('#history-view').addEventListener('click', (e) => {
  const dup = e.target.closest('[data-duplicate-history]')?.dataset.duplicateHistory;
  if (dup) return duplicateTask(dup, null);
  onCommentEdit(e);
});

// ---------- Clients : liste et fiche (#clients/<id>) ----------
const initials = (name) => esc(initialsOf(name));
const logoHTML = (c, size) => c.logo
  ? `<img src="${esc(c.logo)}" alt="" class="${size} rounded-lg object-cover bg-white border border-slate-200" />`
  : `<span class="${size} rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-semibold text-slate-400">${initials(c.name)}</span>`;
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

// Liste : recherche, filtre (Actifs par défaut, Tous s'il n'y a aucun client actif) et tri, conservés en mémoire.
const CLIENTS_LIST_FILTERS = [['actifs', 'Actifs'], ['inactifs', 'Inactifs'], ['tous', 'Tous']];
const clientsList = { query: '', filter: null, sort: 'nom' };

function clientCardHTML(k) {
  const c = k.client;
  const inactive = k.open === 0;
  const projets = !k.total ? 'Aucun projet' : `${k.open ? `${k.open} en cours` : 'Aucun en cours'} · ${plural(k.total, 'projet')}`;
  const semaine = k.week ? plural(k.week, 'tâche') : 'Aucune tâche';
  const over = k.overCount > 0;
  let time;
  if (inactive) time = `<span class="block text-xs text-slate-400">${k.lastDoneYear ? `Dernier projet terminé en ${k.lastDoneYear}` : '—'}</span>`;
  else if (k.estimated > 0) {
    const pct = Math.min(100, k.pct ?? 0);
    time = `<span class="block text-xs tabular-nums ${over ? 'font-medium text-amber-700' : 'text-slate-500'}">${fmtH(k.spent)} / ${fmtH(k.estimated)}</span>
      <span class="mt-1 block h-1 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"
        aria-label="Temps passé sur l’estimé des projets en cours"><span class="block h-full rounded-full ${over ? 'bg-amber-500' : 'bg-slate-900'}" style="width:${pct}%"></span></span>`;
  } else time = `<span class="block text-xs text-slate-500 tabular-nums">${k.spent ? `${fmtH(k.spent)} · sans estimé` : '—'}</span>`;
  return `
      <li class="flex">
        <a href="#clients/${c.id}" class="flex-1 min-w-0 flex flex-col gap-3 border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition ${inactive ? 'bg-slate-50' : 'bg-white shadow-sm'}">
          <span class="flex items-center gap-3">
            <span class="${inactive ? 'opacity-60' : ''}">${logoHTML(c, 'w-12 h-12 shrink-0')}</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium truncate ${inactive ? 'text-slate-500' : ''}">${esc(c.name)}</span>
              <span class="block text-xs text-slate-500 truncate">${c.website ? esc(hostOf(c.website)) : 'Pas de site web'}</span>
            </span>
            ${over ? `<span class="shrink-0 text-[11px] font-medium rounded px-1.5 py-0.5 bg-amber-50 text-amber-700" title="Projets dont l’estimé est dépassé">${k.overCount} dépassé${k.overCount > 1 ? 's' : ''}</span>` : ''}
          </span>
          <span class="flex items-center justify-between gap-2 text-xs">
            <span class="text-slate-500">${projets}</span>
            <span class="${k.week && !inactive ? 'font-medium text-slate-700' : 'text-slate-400'}" title="Tâches planifiées cette semaine">${semaine}</span>
          </span>
          <span class="block">${time}</span>
        </a>
      </li>`;
}

function renderClients() {
  const id = currentRoute() === 'clients' ? routeParam(location.hash) : '';
  const client = clients.find((c) => c.id === id);
  $('#clients-index').classList.toggle('hidden', !!client);
  $('#client-page').classList.toggle('hidden', !client);
  $('#clients-count').textContent = clients.length;
  if (client) return renderClientPage(client);
  $('#client-edit-form').dataset.id = '';
  const list = clientsList;
  const probe = clientCards(clients, projects, tasks, history, { query: list.query, filter: 'tous' });
  const filter = list.filter ?? defaultClientFilter(probe.counts);
  const { cards, counts } = clientCards(clients, projects, tasks, history, { query: list.query, filter, sort: list.sort });
  $('#clients-filter').innerHTML = CLIENTS_LIST_FILTERS.map(([key, label]) => `
    <button type="button" data-clients-filter="${key}" aria-pressed="${filter === key}"
      class="px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 aria-[pressed=true]:bg-slate-900 aria-[pressed=true]:text-white transition">${label} · ${counts[key]}</button>`).join('');
  $('#clients-sort').value = list.sort;
  $('#clients-result').textContent = list.query || filter !== 'tous' ? plural(cards.length, 'client') : '';
  $('#clients-grid').innerHTML = cards.map(clientCardHTML).join('')
    || `<li class="text-sm text-slate-400 sm:col-span-2 xl:col-span-3">${clients.length ? `Aucun client ne correspond.${list.query || filter !== 'tous' ? ' <button type="button" data-clients-reset class="underline hover:text-slate-900">Tout afficher</button>' : ''}` : 'Aucun client pour le moment.'}</li>`;
}

$('#clients-search').addEventListener('input', (e) => { clientsList.query = e.target.value; renderClients(); });
$('#clients-sort').addEventListener('change', (e) => { clientsList.sort = e.target.value; renderClients(); });
$('#clients-index').addEventListener('click', (e) => {
  const key = e.target.closest('[data-clients-filter]')?.dataset.clientsFilter;
  if (key) { clientsList.filter = key; return renderClients(); }
  if (e.target.closest('[data-clients-reset]')) {
    clientsList.query = ''; clientsList.filter = 'tous'; $('#clients-search').value = '';
    renderClients();
  }
});

const CLIENT_FILTERS = [['en_cours', 'En cours'], ['termine', 'Terminés'], ['tous', 'Tous']];
let clientFilter = 'en_cours'; // filtre de la liste des projets de la fiche
let clientFilterFor = ''; // client auquel il s'applique : changer de fiche le réinitialise

function statTile(label, value, detail, { alert = false, bar = null } = {}) {
  return `
    <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <dt class="text-xs font-medium text-slate-500">${esc(label)}</dt>
      <dd class="mt-1 text-2xl font-semibold tracking-tight tabular-nums ${alert ? 'text-amber-700' : ''}">${esc(value)}</dd>
      <dd class="mt-0.5 text-xs ${alert ? 'text-amber-700' : 'text-slate-500'}">${esc(detail)}</dd>
      ${bar === null ? '' : `<div class="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${bar}"
        aria-label="Temps passé sur l’estimé"><div class="h-full rounded-full bg-slate-900" style="width:${Math.min(100, bar)}%"></div></div>`}
    </div>`;
}

function clientStatsHTML(o) {
  const worst = o.over[0];
  const week = o.week;
  return [
    statTile('Projets en cours', String(o.open), `sur ${plural(o.total, 'projet')}`),
    statTile('Temps passé · projets en cours', fmtH(o.spent),
      o.estimated > 0 ? `sur ${fmtH(o.estimated)} estimées · ${o.pct} %` : 'aucun estimé renseigné',
      { bar: o.estimated > 0 ? o.pct : null }),
    worst
      ? statTile('Estimé dépassé', plural(o.over.length, 'projet'),
        `${worst.project.name} · +${fmtH(worst.excess)}${o.over.length > 1 ? ` · et ${o.over.length - 1} autre${o.over.length > 2 ? 's' : ''}` : ''}`, { alert: true })
      : statTile('Estimé dépassé', 'Aucun', o.estimated > 0 ? 'tous les projets tiennent leur estimé' : 'aucun estimé renseigné'),
    statTile('Cette semaine', week.planned.length ? plural(week.planned.length, 'tâche') : 'Aucune tâche',
      week.planned.length ? `${fmtH(week.hours)} planifiées · ${plural(week.done, 'terminée')}` : 'rien de planifié'),
  ].join('');
}

const clientLinkChip = (l) => `
  <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" draggable="false" title="${esc(l.url)}"
     class="max-w-[10rem] truncate text-[11px] font-medium rounded px-1.5 py-0.5 border transition ${l.quote
       ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
       : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}">${esc(l.label)}</a>`;

function clientProjectHTML({ project: p, time, budget: b, links: ls }) {
  const done = p.status === 'termine';
  const meta = [p.type, p.year].filter(Boolean).join(' · ');
  const timeCell = b
    ? `<p class="text-xs tabular-nums ${b.over ? 'font-medium text-amber-700' : 'text-slate-500'}">${fmtH(b.spent)} / ${fmtH(b.estimated)}</p>
       <div class="mt-1 h-1 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${b.pct}"
            aria-label="Avancement du temps passé sur l’estimé"><div class="h-full rounded-full ${b.over ? 'bg-amber-500' : done ? 'bg-slate-300' : 'bg-slate-900'}" style="width:${b.pct}%"></div></div>`
    : time.spent ? `<p class="text-xs text-slate-400 tabular-nums">${fmtH(time.spent)} · sans estimé</p>` : '<p class="text-xs text-slate-300" aria-label="Aucun temps">—</p>';
  const badge = done ? ['bg-slate-100 text-slate-600', 'Terminé']
    : b?.over ? ['bg-amber-50 text-amber-700', 'Estimé dépassé'] : ['bg-emerald-50 text-emerald-700', 'En cours'];
  const action = done
    ? `<button type="button" class="text-xs font-medium px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 transition" data-reopen="${p.id}">Rouvrir</button>`
    : `<button type="button" class="text-xs px-2 py-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition" data-open-project="${p.id}">Ouvrir</button>`;
  return `
    <li class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 border-t border-slate-100 first:border-0 sm:first:border-t">
      <div class="min-w-0 flex-1 basis-56">
        <button type="button" class="block max-w-full text-left truncate text-sm font-medium hover:underline ${done ? 'text-slate-500' : ''}" data-open-project="${p.id}">${esc(p.name)}</button>
        ${meta || ls.length ? `<p class="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">${meta ? `<span>${esc(meta)}</span>` : ''}${ls.map(clientLinkChip).join('')}</p>` : ''}
      </div>
      <div class="w-36 shrink-0">${timeCell}</div>
      <div class="flex items-center justify-end gap-2 w-full sm:w-52 shrink-0">
        <span class="text-[11px] font-medium rounded px-1.5 py-0.5 ${badge[0]}">${badge[1]}</span>${action}
      </div>
    </li>`;
}

// Tâche d'une liste de la fiche : case à cocher (planning) ou case figée (consignée), projet, jour ou date, heures.
function clientTaskHTML(t, { detail, hours, toggle }) {
  const p = projects.find((x) => x.id === t.project_id);
  const done = toggle ? t.is_completed : true;
  return `
    <li class="flex items-start gap-2.5 py-1.5">
      <input type="checkbox" class="chk mt-0.5" ${done ? 'checked' : ''} ${toggle ? `data-toggle="${t.id}"` : 'disabled'} aria-label="${toggle ? 'Terminée' : 'Consignée'}" />
      <span class="min-w-0 flex-1">
        <span class="block text-sm ${done ? 'text-slate-400 line-through' : ''}">${esc(t.task_name)}</span>
        <span class="block text-xs text-slate-500 truncate">${esc([p?.name, detail].filter(Boolean).join(' · '))}</span>
      </span>
      <span class="text-xs text-slate-500 tabular-nums">${fmtH(hours)}</span>
    </li>`;
}

const WEEK_LIST_MAX = 8;

function renderClientPage(c) {
  $('#client-edit-form').dataset.id = c.id; // le formulaire de la fenêtre n'est rempli qu'à son ouverture
  const logo = c.logo
    ? `<img src="${esc(c.logo)}" alt="Logo de ${esc(c.name)}" class="w-full h-full object-cover" />`
    : initials(c.name);
  $('#client-logo').innerHTML = logo;
  $('#client-logo-preview').innerHTML = logo;
  $('#client-logo-clear').disabled = !c.logo;
  $('#client-title').textContent = c.name;
  $('#client-dialog-title').textContent = `Modifier « ${c.name} »`;

  const o = clientOverview(projects, tasks, history, c.id);
  const site = $('#client-site');
  site.classList.toggle('hidden', !c.website);
  $('#client-site-sep').classList.toggle('hidden', !c.website || !o.total);
  if (c.website) { site.href = c.website; site.textContent = hostOf(c.website); }
  $('#client-since').textContent = [o.since && `Client depuis ${o.since}`, o.total && plural(o.total, 'projet')].filter(Boolean).join(' · ') || 'Aucun projet pour le moment';
  $('#client-stats').innerHTML = clientStatsHTML(o);

  // Projets : filtre (réinitialisé à chaque changement de fiche ; « Tous » si rien n'est en cours)
  if (clientFilterFor !== c.id) { clientFilterFor = c.id; clientFilter = o.open || !o.done ? 'en_cours' : 'tous'; }
  const counts = { en_cours: o.open, termine: o.done, tous: o.total };
  $('#client-filter').innerHTML = CLIENT_FILTERS.map(([key, label]) => `
    <button type="button" data-client-filter="${key}" aria-pressed="${clientFilter === key}"
      class="px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 aria-[pressed=true]:bg-slate-900 aria-[pressed=true]:text-white transition">${label} · ${counts[key]}</button>`).join('');
  $('#client-projects-count').textContent = o.total;
  const rows = clientProjectRows(projects, tasks, history, links, c.id, clientFilter);
  $('#client-projects').innerHTML = rows.map(clientProjectHTML).join('')
    || `<li class="py-3 text-sm text-slate-400">${o.total ? 'Aucun projet dans ce filtre.' : 'Aucun projet rattaché.'}</li>`;
  const more = $('#client-more');
  more.classList.toggle('hidden', !(clientFilter === 'en_cours' && o.done));
  more.innerHTML = `<button type="button" data-client-filter="tous" class="text-xs text-slate-500 hover:text-slate-900 px-1 py-1 transition">Afficher les ${plural(o.done, 'projet')} terminé${o.done > 1 ? 's' : ''}</button>`;

  // Cette semaine et dernières tâches consignées
  const w = o.week;
  $('#client-week').innerHTML = w.planned.slice(0, WEEK_LIST_MAX).map((t) => clientTaskHTML(t, { detail: dayLabel(t.day_of_week), hours: t.estimated_hours, toggle: true })).join('')
    || '<li class="py-1.5 text-sm text-slate-400">Aucune tâche planifiée cette semaine.</li>';
  const extra = [w.planned.length > WEEK_LIST_MAX && `+ ${plural(w.planned.length - WEEK_LIST_MAX, 'autre')} dans le planning`,
    w.parked && `+ ${plural(w.parked, 'tâche')} rangée${w.parked > 1 ? 's' : ''} dans le sas`].filter(Boolean);
  $('#client-week-more').textContent = extra.join(' · ');
  $('#client-week-more').classList.toggle('hidden', !extra.length);
  $('#client-consigned').innerHTML = clientConsigned(projects, history, c.id)
    .map((t) => clientTaskHTML(t, { detail: fmtDate(t.consigned_at, SHORT_DATE), hours: hoursSpent(t), toggle: false })).join('')
    || '<li class="py-1.5 text-sm text-slate-400">Aucune tâche consignée.</li>';

  const blocker = deleteClientBlocker(c, projects, DEFAULT_CLIENT);
  $('#client-delete').disabled = !!blocker;
  $('#client-delete-reason').textContent = blocker || 'Action irréversible.';
}

const currentClient = () => clients.find((c) => c.id === $('#client-edit-form').dataset.id);

// « Modifier la fiche » : logo, nom et site web dans une fenêtre, remplie à l'ouverture.
const clientDialog = $('#client-dialog');
$('#client-edit').addEventListener('click', () => {
  const c = currentClient();
  if (!c) return;
  const f = $('#client-edit-form');
  f.client_name.value = c.name;
  f.website.value = c.website ?? '';
  $('#client-error').classList.add('hidden');
  clientDialog.showModal();
});
$('#client-dialog-cancel').addEventListener('click', () => clientDialog.close());
clientDialog.addEventListener('click', (e) => { if (e.target === clientDialog) clientDialog.close(); });

function fail(el, ex) {
  console.error(ex);
  el.textContent = ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message;
  el.classList.remove('hidden');
}

$('#client-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#clients-error');
  err.classList.add('hidden');
  try {
    const name = f.client_name.value.trim();
    const msg = clientNameError(clients, null, name);
    if (msg) throw new Error(msg);
    const [created] = await api('clients', '', { method: 'POST', body: { name }, prefer: 'return=representation' });
    clients.push(created);
    clients.sort((a, b) => a.name.localeCompare(b.name));
    f.reset();
    location.hash = `#clients/${created.id}`;
  } catch (ex) { fail(err, ex); }
});

$('#client-edit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#client-error');
  err.classList.add('hidden');
  const c = currentClient();
  try {
    const name = f.client_name.value.trim();
    const msg = clientNameError(clients, c.id, name);
    if (msg) throw new Error(msg);
    if (same(c.name, DEFAULT_CLIENT) && !same(name, DEFAULT_CLIENT)) throw new Error('Ce client par défaut ne peut pas être renommé.');
    const website = normalizeUrl(f.website.value) || null;
    await api('clients', `?id=eq.${c.id}`, { method: 'PATCH', body: { name, website } });
    if (name !== c.name) {
      const ids = projects.filter((p) => p.client_id === c.id).map((p) => p.id);
      if (ids.length) await api('tasks', `?project_id=in.(${ids.join(',')})`, { method: 'PATCH', body: { client_name: name } });
      projects.forEach((p) => { if (p.client_id === c.id) p.clients.name = name; });
      tasks.concat(history).forEach((t) => {
        if (!ids.includes(t.project_id)) return;
        t.client_name = name;
        if (t.projects?.clients) t.projects.clients.name = name;
      });
    }
    Object.assign(c, { name, website });
    clients.sort((a, b) => a.name.localeCompare(b.name));
    clientDialog.close();
    render();
    toast('Client enregistré');
  } catch (ex) { fail(err, ex); }
});

// Logo : image redimensionnée à 128 px (côté le plus long) et stockée en data URL
const LOGO_MAX = 128;
function resizeLogo(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Ce fichier n’est pas une image.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, LOGO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible.')); };
    img.src = url;
  });
}

async function saveLogo(logo) {
  const c = currentClient();
  const err = $('#client-error');
  err.classList.add('hidden');
  try {
    await api('clients', `?id=eq.${c.id}`, { method: 'PATCH', body: { logo } });
    c.logo = logo;
    render();
  } catch (ex) { fail(err, ex); }
}

$('#client-logo-pick').addEventListener('click', () => $('#client-logo-file').click());
$('#client-logo-clear').addEventListener('click', () => saveLogo(null));
$('#client-logo-file').addEventListener('change', async (e) => {
  const input = e.target;
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  try {
    await saveLogo(await resizeLogo(file));
  } catch (ex) { fail($('#client-error'), ex); }
});

const clientProjectForm = $('#client-project-form');
function toggleClientProjectForm(open) {
  clientProjectForm.classList.toggle('hidden', !open);
  $('#client-project-toggle').setAttribute('aria-expanded', String(open));
  if (open) clientProjectForm.project_name.focus(); else clientProjectForm.reset();
}
$('#client-project-toggle').addEventListener('click', () => toggleClientProjectForm(clientProjectForm.classList.contains('hidden')));
$('#client-project-cancel').addEventListener('click', () => toggleClientProjectForm(false));

clientProjectForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const c = currentClient();
  $('#client-page-error').classList.add('hidden');
  run(async () => {
    const name = f.project_name.value.trim();
    if (projects.some((p) => p.client_id === c.id && same(p.name, name))) throw new Error('Ce client a déjà un projet portant ce nom.');
    await ensureProject(c.name, name);
    toggleClientProjectForm(false);
    clientFilter = 'en_cours'; // le nouveau projet est « en cours » : le rendre visible
    render();
  });
});

// Filtre de la liste des projets de la fiche
$('#client-page').addEventListener('click', (e) => {
  const key = e.target.closest('[data-client-filter]')?.dataset.clientFilter;
  if (!key) return;
  clientFilter = key;
  render();
});

$('#client-delete').addEventListener('click', async () => {
  const c = currentClient();
  const err = $('#client-page-error');
  err.classList.add('hidden');
  if (deleteClientBlocker(c, projects, DEFAULT_CLIENT)) return;
  if (!await askConfirm({ title: `Supprimer le client « ${c.name} » ?`, message: 'Cette action est irréversible.', confirmLabel: 'Supprimer', danger: true })) return;
  try {
    await api('clients', `?id=eq.${c.id}`, { method: 'DELETE' });
    clients = clients.filter((x) => x.id !== c.id);
    location.hash = '#clients';
    render();
    toast('Client supprimé');
  } catch (ex) { fail(err, ex); }
});

// ---------- Réglages : types de projet ----------
// Un type saisi qui correspond (casse ignorée) à un type par défaut prend son écriture exacte.
function canonicalType(raw) {
  const name = String(raw ?? '').trim();
  if (!name) return null;
  return projectTypes.find((t) => same(t.name, name))?.name ?? name;
}

function fillTypeList() {
  $('#types-datalist').innerHTML = typeSuggestions(projectTypes, projects)
    .map((t) => `<option value="${esc(t.name)}">${t.custom ? 'personnalisé' : ''}</option>`).join('');
}

const typeUsage = (name) => projects.filter((p) => p.type && same(p.type, name)).length;
const ICON_BTN = 'w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition';

function renderRecurrencesSettings() {
  const active = recurrences.filter((x) => x.active);
  $('#recurrences-list').innerHTML = active.map((x) => {
    const p = projects.find((pr) => pr.id === x.project_id);
    return `
      <li class="flex flex-wrap items-center gap-2 py-2 text-sm">
        <span class="min-w-0 flex-1 basis-48">
          <span class="block truncate font-medium">↻ ${esc(x.task_name)}</span>
          <span class="block truncate text-xs text-slate-500">${esc(recurrenceLabel(x))}${p ? ` · ${esc(p.clients.name)} · ${esc(p.name)}` : ''}</span>
        </span>
        <button type="button" data-stop-series="${x.id}"
          class="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-100 transition">Ne plus répéter</button>
      </li>`;
  }).join('') || '<li class="py-2 text-sm text-slate-400">Aucune tâche récurrente.</li>';
}

$('#recurrences-list').addEventListener('click', async (e) => {
  const id = e.target.closest('[data-stop-series]')?.dataset.stopSeries;
  if (!id) return;
  const x = recurrences.find((y) => y.id === id);
  const ok = await askConfirm({
    title: `Ne plus répéter « ${x.task_name} » ?`,
    message: 'Aucune nouvelle occurrence ne sera créée. Les occurrences déjà présentes dans le planning ou le sas restent en place.',
    confirmLabel: 'Ne plus répéter',
  });
  if (!ok) return;
  x.active = false;
  render();
  run(() => api('recurrences', `?id=eq.${id}`, { method: 'PATCH', body: { active: false } }), () => { x.active = true; });
});

function renderSettings() {
  renderLabelsSettings();
  renderRecurrencesSettings();
  const list = [...projectTypes].sort((a, b) => a.position - b.position);
  $('#types-list').innerHTML = list.map((t, i) => {
    const n = typeUsage(t.name);
    return `
      <li class="flex items-center gap-2 py-1.5">
        <span class="w-5 text-right text-xs text-slate-400 tabular-nums">${i + 1}</span>
        <input value="${esc(t.name)}" data-type-rename="${t.id}" autocomplete="off" aria-label="Nom du type ${esc(t.name)}"
          class="min-w-0 flex-1 px-2 py-1 text-sm rounded-md bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-slate-300 focus:outline-none" />
        <span class="text-xs text-slate-500 tabular-nums whitespace-nowrap">${n} projet${n > 1 ? 's' : ''}</span>
        <button type="button" class="${ICON_BTN}" data-type-move="${t.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} title="Monter" aria-label="Monter ${esc(t.name)}">↑</button>
        <button type="button" class="${ICON_BTN}" data-type-move="${t.id}" data-dir="1" ${i === list.length - 1 ? 'disabled' : ''} title="Descendre" aria-label="Descendre ${esc(t.name)}">↓</button>
        <button type="button" class="${ICON_BTN} hover:!text-red-600" data-type-delete="${t.id}" title="Supprimer" aria-label="Supprimer ${esc(t.name)}">×</button>
      </li>`;
  }).join('') || '<li class="py-2 text-sm text-slate-400">Aucun type par défaut.</li>';
  const custom = typeSuggestions(projectTypes, projects).filter((t) => t.custom);
  $('#custom-types').innerHTML = custom.length ? `
    <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Types personnalisés (saisis sur des projets)</h4>
    <ul class="flex flex-wrap gap-1.5">${custom.map((t) => `
      <li class="inline-flex items-center gap-1.5 text-xs rounded-md border border-slate-200 bg-slate-50 pl-2 pr-1 py-1">
        <span>${esc(t.name)}</span><span class="text-slate-400 tabular-nums">${typeUsage(t.name)}</span>
        <button type="button" class="rounded px-1.5 py-0.5 font-medium text-slate-600 hover:bg-white hover:text-slate-900 transition" data-type-promote="${esc(t.name)}"
          title="Ajouter aux types par défaut">+ Défaut</button>
      </li>`).join('')}</ul>` : '';
}

const typesError = (ex) => fail($('#types-error'), ex);

async function addType(name) {
  $('#types-error').classList.add('hidden');
  const msg = typeNameError(projectTypes, null, name);
  if (msg) throw new Error(msg);
  const position = Math.max(0, ...projectTypes.map((t) => t.position)) + 1;
  const [created] = await api('project_types', '', { method: 'POST', body: { name: name.trim(), position }, prefer: 'return=representation' });
  projectTypes.push(created);
  render();
}

$('#type-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    await addType(f.type_name.value);
    f.reset();
    f.type_name.focus();
  } catch (ex) { typesError(ex); }
});

// Renommage : le nouveau nom s'applique aussi aux projets qui portaient l'ancien.
$('#types-list').addEventListener('change', async (e) => {
  const id = e.target.dataset.typeRename;
  if (!id) return;
  const t = projectTypes.find((x) => x.id === id);
  const name = e.target.value.trim();
  $('#types-error').classList.add('hidden');
  try {
    if (name === t.name) return;
    const msg = typeNameError(projectTypes, id, name);
    if (msg) throw new Error(msg);
    const old = t.name;
    await api('project_types', `?id=eq.${id}`, { method: 'PATCH', body: { name } });
    await api('projects', `?type=eq.${encodeURIComponent(old)}`, { method: 'PATCH', body: { type: name } });
    t.name = name;
    projects.forEach((p) => { if (p.type === old) p.type = name; });
    render();
    toast('Type renommé');
  } catch (ex) {
    e.target.value = t.name;
    typesError(ex);
  }
});
$('#types-list').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.dataset.typeRename) { e.preventDefault(); e.target.blur(); }
  if (e.key === 'Escape' && e.target.dataset.typeRename) {
    e.target.value = projectTypes.find((x) => x.id === e.target.dataset.typeRename).name;
    e.target.blur();
  }
});

$('#settings-view').addEventListener('click', async (e) => {
  const moveId = e.target.closest('[data-type-move]')?.dataset.typeMove;
  const deleteId = e.target.closest('[data-type-delete]')?.dataset.typeDelete;
  const promote = e.target.closest('[data-type-promote]')?.dataset.typePromote;
  if (moveId) {
    const next = moveItem(projectTypes, moveId, +e.target.closest('[data-type-move]').dataset.dir);
    const changed = next.filter((t) => projectTypes.find((x) => x.id === t.id).position !== t.position);
    const snapshot = projectTypes;
    projectTypes = next;
    render();
    run(() => Promise.all(changed.map((t) => api('project_types', `?id=eq.${t.id}`, { method: 'PATCH', body: { position: t.position } }))),
      () => { projectTypes = snapshot; });
  } else if (deleteId) {
    const t = projectTypes.find((x) => x.id === deleteId);
    const n = typeUsage(t.name);
    const ok = await askConfirm({
      title: `Supprimer le type « ${t.name} » ?`,
      message: n ? `${n > 1 ? `Les ${n} projets qui l’utilisent le gardent` : 'Le projet qui l’utilise le garde'} : il deviendra un type personnalisé.` : 'Aucun projet ne l’utilise.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    const snapshot = projectTypes;
    projectTypes = projectTypes.filter((x) => x.id !== deleteId);
    render();
    run(() => api('project_types', `?id=eq.${deleteId}`, { method: 'DELETE' }), () => { projectTypes = snapshot; });
  } else if (promote) {
    try { await addType(promote); } catch (ex) { typesError(ex); }
  }
});

// ---------- Réglages : étiquettes ----------
const colorOptions = (selected) => LABEL_COLORS.map((c) => `<option value="${c}" ${c === selected ? 'selected' : ''}>${TINTS[c].name}</option>`).join('');
const labelUsage = (id) => tasks.concat(history).filter((t) => (t.label_ids || []).includes(id)).length;

function renderLabelsSettings() {
  const list = [...labels].sort((a, b) => a.position - b.position);
  $('#labels-list').innerHTML = list.map((l, i) => {
    const n = labelUsage(l.id);
    return `
      <li class="flex flex-wrap items-center gap-2 py-1.5">
        <span class="w-3 h-3 shrink-0 rounded-full ${tint(l).dot}" aria-hidden="true"></span>
        <input value="${esc(l.name)}" data-label-rename="${l.id}" autocomplete="off" aria-label="Nom de l’étiquette ${esc(l.name)}"
          class="min-w-0 flex-1 basis-32 px-2 py-1 text-sm rounded-md bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-slate-300 focus:outline-none" />
        <select data-label-color="${l.id}" aria-label="Teinte de ${esc(l.name)}"
          class="px-2 py-1 text-sm rounded-md bg-slate-50 border border-transparent hover:border-slate-200 focus:border-slate-300 focus:outline-none">${colorOptions(l.color)}</select>
        <label class="inline-flex items-center gap-1.5 text-xs text-slate-600" title="Ajoute une heure et un lien de visio aux tâches qui la portent">
          <input type="checkbox" class="chk" data-label-meeting="${l.id}" ${l.is_meeting ? 'checked' : ''} /> Réunion
        </label>
        <span class="w-16 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">${n} tâche${n > 1 ? 's' : ''}</span>
        <button type="button" class="${ICON_BTN}" data-label-move="${l.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} title="Monter (plus prioritaire)" aria-label="Monter ${esc(l.name)}">↑</button>
        <button type="button" class="${ICON_BTN}" data-label-move="${l.id}" data-dir="1" ${i === list.length - 1 ? 'disabled' : ''} title="Descendre" aria-label="Descendre ${esc(l.name)}">↓</button>
        <button type="button" class="${ICON_BTN} hover:!text-red-600" data-label-delete="${l.id}" title="Supprimer" aria-label="Supprimer ${esc(l.name)}">×</button>
      </li>`;
  }).join('') || '<li class="py-2 text-sm text-slate-400">Aucune étiquette.</li>';
  const sel = $('#label-form').color;
  if (!sel.options.length) sel.innerHTML = colorOptions('bleu');
}

const labelsError = (ex) => fail($('#labels-error'), ex);

$('#label-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  $('#labels-error').classList.add('hidden');
  try {
    const name = f.label_name.value.trim();
    const msg = labelNameError(labels, null, name);
    if (msg) throw new Error(msg);
    const position = Math.max(0, ...labels.map((l) => l.position)) + 1;
    const [created] = await api('labels', '', {
      method: 'POST', body: { name, color: f.color.value, is_meeting: f.is_meeting.checked, position }, prefer: 'return=representation',
    });
    labels.push(created);
    f.label_name.value = '';
    f.is_meeting.checked = false;
    render();
    f.label_name.focus();
  } catch (ex) { labelsError(ex); }
});

function patchLabel(l, patch) {
  const prev = { ...l };
  Object.assign(l, patch);
  render();
  run(() => api('labels', `?id=eq.${l.id}`, { method: 'PATCH', body: patch }), () => { Object.assign(l, prev); });
}

$('#labels-list').addEventListener('change', (e) => {
  const { labelRename, labelColor, labelMeeting } = e.target.dataset;
  $('#labels-error').classList.add('hidden');
  if (labelRename) {
    const l = labels.find((x) => x.id === labelRename);
    const name = e.target.value.trim();
    if (name === l.name) return;
    const msg = labelNameError(labels, l.id, name);
    if (msg) { e.target.value = l.name; labelsError(new Error(msg)); return; }
    patchLabel(l, { name });
  } else if (labelColor) {
    patchLabel(labels.find((x) => x.id === labelColor), { color: e.target.value });
  } else if (labelMeeting) {
    patchLabel(labels.find((x) => x.id === labelMeeting), { is_meeting: e.target.checked });
  }
});
$('#labels-list').addEventListener('keydown', (e) => {
  if (!e.target.dataset.labelRename) return;
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
  if (e.key === 'Escape') { e.target.value = labels.find((x) => x.id === e.target.dataset.labelRename).name; e.target.blur(); }
});

$('#labels-list').addEventListener('click', async (e) => {
  const moveBtn = e.target.closest('[data-label-move]');
  const deleteId = e.target.closest('[data-label-delete]')?.dataset.labelDelete;
  if (moveBtn) {
    const next = moveItem(labels, moveBtn.dataset.labelMove, +moveBtn.dataset.dir);
    const changed = next.filter((l) => labels.find((x) => x.id === l.id).position !== l.position);
    const snapshot = labels;
    labels = next;
    render();
    run(() => Promise.all(changed.map((l) => api('labels', `?id=eq.${l.id}`, { method: 'PATCH', body: { position: l.position } }))),
      () => { labels = snapshot; });
  } else if (deleteId) {
    // Suppression : l'étiquette est retirée des tâches qui la portent (heure et lien conservés, masqués).
    const l = labels.find((x) => x.id === deleteId);
    const used = tasks.concat(history).filter((t) => (t.label_ids || []).includes(deleteId));
    const ok = await askConfirm({
      title: `Supprimer l’étiquette « ${l.name} » ?`,
      message: used.length
        ? `Elle sera retirée de ${used.length > 1 ? `${used.length} tâches` : 'la tâche qui la porte'} (historique compris).`
        : 'Aucune tâche ne la porte.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    const snapshot = { labels, ids: used.map((t) => [t, t.label_ids]) };
    labels = labels.filter((x) => x.id !== deleteId);
    used.forEach((t) => { t.label_ids = t.label_ids.filter((id) => id !== deleteId); });
    render();
    run(async () => {
      await Promise.all(used.map((t) => api('tasks', `?id=eq.${t.id}`, { method: 'PATCH', body: { label_ids: t.label_ids } })));
      await api('labels', `?id=eq.${deleteId}`, { method: 'DELETE' });
    }, () => { labels = snapshot.labels; snapshot.ids.forEach(([t, ids]) => { t.label_ids = ids; }); });
  }
});

// ---------- Import Google Agenda (Google Identity Services, lecture seule, sans serveur) ----------
const GCAL_API = 'https://www.googleapis.com/calendar/v3';
const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const GCAL_CALS_KEY = 'planning_gcal_calendars';
const GCAL_PROJECT_KEY = 'planning_gcal_last_project';
const gcalDialog = $('#gcal-dialog');
let gcalToken = null; // { access_token, expires_at } — en mémoire seulement (environ 1 h)
let gcalCalendars = [];
let gcalItems = []; // événements proposés (plan d'import)

// Script Google chargé à l'avance : la fenêtre de consentement doit s'ouvrir directement au clic.
let gisLoading = null;
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisLoading ??= new Promise((resolve, reject) => {
    const el = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true });
    el.onload = () => resolve();
    el.onerror = () => { gisLoading = null; reject(new Error('Impossible de charger le service de connexion Google.')); };
    document.head.append(el);
  });
  return gisLoading;
}

function gcalAccessToken() {
  return new Promise((resolve, reject) => {
    if (gcalToken && gcalToken.expires_at > Date.now() + 60000) return resolve(gcalToken.access_token);
    if (!window.google?.accounts?.oauth2) return reject(new Error('Connexion Google en cours de chargement : réessaie dans un instant.'));
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GCAL_SCOPE,
      callback: (resp) => {
        if (resp.error) return reject(new Error(resp.error === 'access_denied' ? 'Accès à l’agenda refusé.' : `Connexion Google refusée (${resp.error}).`));
        gcalToken = { access_token: resp.access_token, expires_at: Date.now() + (resp.expires_in || 3600) * 1000 };
        resolve(gcalToken.access_token);
      },
      error_callback: (err) => reject(new Error(err?.type === 'popup_closed' ? 'Fenêtre Google fermée avant la fin.'
        : err?.type === 'popup_failed_to_open' ? 'Fenêtre Google bloquée : autorise les fenêtres pop-up pour ce site.'
          : 'Connexion Google impossible.')),
    });
    client.requestAccessToken();
  });
}

async function gcalGet(path) {
  const res = await fetch(`${GCAL_API}/${path}`, { headers: { Authorization: `Bearer ${gcalToken.access_token}` } });
  if (res.status === 401) { gcalToken = null; throw new Error('Session Google expirée : relance l’import.'); }
  if (res.status === 403) throw new Error('Accès refusé par Google : vérifie que l’API Google Calendar est activée dans le projet Google Cloud.');
  if (!res.ok) throw new Error(`Google Agenda ${res.status} : ${await res.text()}`);
  return res.json();
}

const gcalStatus = (msg, error = false) => {
  const el = $('#gcal-status');
  el.textContent = msg;
  el.classList.toggle('text-red-700', error);
  el.classList.toggle('text-slate-600', !error);
};

function storedCalendars() {
  try { return JSON.parse(localStorage.getItem(GCAL_CALS_KEY)) || null; } catch { return null; }
}

$('#import-gcal').addEventListener('click', async () => {
  const monday = planningMonday(new Date());
  $('#gcal-week').textContent = `Semaine du ${monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} : réunions visio du lundi au vendredi`;
  $('#gcal-events').classList.add('hidden');
  $('#gcal-calendars-box').classList.add('hidden');
  $('#gcal-import').disabled = true;
  gcalDialog.showModal();
  if (!GOOGLE_CLIENT_ID) {
    return gcalStatus('Connexion Google non configurée : il manque l’identifiant client OAuth (GOOGLE_CLIENT_ID dans app.js).', true);
  }
  if (!labels.some((l) => l.is_meeting)) {
    return gcalStatus('Aucune étiquette « réunion » : crée-en une dans Réglages › Étiquettes avant d’importer.', true);
  }
  gcalStatus('Connexion à Google…');
  try {
    await gcalAccessToken(); // appelé tout de suite : la fenêtre Google s'ouvre dans le geste du clic
    gcalStatus('Lecture de tes agendas…');
    gcalCalendars = (await gcalGet('users/me/calendarList?minAccessRole=reader')).items || [];
    renderGcalCalendars();
    await loadGcalEvents();
  } catch (ex) {
    console.error(ex);
    gcalStatus(ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message, true);
  }
});

function selectedCalendars() {
  const stored = storedCalendars();
  const ids = gcalCalendars.map((c) => c.id);
  const chosen = (stored || []).filter((id) => ids.includes(id));
  return chosen.length ? chosen : gcalCalendars.filter((c) => c.primary).map((c) => c.id);
}

function renderGcalCalendars() {
  const chosen = selectedCalendars();
  $('#gcal-cal-count').textContent = gcalCalendars.filter((c) => chosen.includes(c.id)).map((c) => c.summaryOverride || c.summary).join(', ') || 'aucun';
  $('#gcal-calendars').innerHTML = gcalCalendars.map((c) => `
    <label class="flex items-center gap-2 text-sm text-slate-700 min-w-0">
      <input type="checkbox" class="chk" data-gcal-cal="${esc(c.id)}" ${chosen.includes(c.id) ? 'checked' : ''} />
      <span class="w-2.5 h-2.5 shrink-0 rounded-full" style="background:${esc(c.backgroundColor || '#94a3b8')}"></span>
      <span class="truncate">${esc(c.summaryOverride || c.summary)}</span>
    </label>`).join('');
  $('#gcal-calendars-box').classList.remove('hidden');
}

$('#gcal-calendars').addEventListener('change', async () => {
  const ids = [...document.querySelectorAll('[data-gcal-cal]:checked')].map((i) => i.dataset.gcalCal);
  try { localStorage.setItem(GCAL_CALS_KEY, JSON.stringify(ids)); } catch { /* stockage indisponible */ }
  renderGcalCalendars();
  try { await loadGcalEvents(); } catch (ex) { gcalStatus(ex.message, true); }
});

async function loadGcalEvents() {
  const monday = planningMonday(new Date());
  const saturday = dayDate(monday, 'Vendredi');
  saturday.setDate(saturday.getDate() + 1);
  gcalStatus('Lecture des événements de la semaine…');
  const seen = new Set();
  const items = [];
  for (const id of selectedCalendars()) {
    const q = new URLSearchParams({ singleEvents: 'true', orderBy: 'startTime', maxResults: '250', timeMin: monday.toISOString(), timeMax: saturday.toISOString() });
    const data = await gcalGet(`calendars/${encodeURIComponent(id)}/events?${q}`);
    (data.items || []).forEach((event) => {
      const slot = eventSlot(event, monday);
      const link = extractMeetingLink(event);
      if (!slot || !link || seen.has(event.id)) return; // même événement présent dans deux agendas : une fois
      seen.add(event.id);
      items.push({ event, slot, link });
    });
  }
  items.sort((a, b) => DAYS.indexOf(a.slot.day) - DAYS.indexOf(b.slot.day) || a.slot.start_time.localeCompare(b.slot.start_time));
  let fallback = '';
  try { fallback = localStorage.getItem(GCAL_PROJECT_KEY) || ''; } catch { /* stockage indisponible */ }
  gcalItems = importPlan(items, tasks, history, labels).map((it) => ({
    ...it,
    picked: it.status === 'new' || it.status === 'complete',
    projectId: it.status === 'new' ? suggestProject(it.event, clients, projects, fallback) : '',
  }));
  renderGcalEvents();
}

const GCAL_BADGE = {
  new: ['Nouvelle', 'bg-emerald-50 text-emerald-700'],
  complete: ['Lien à compléter', 'bg-blue-50 text-blue-700'],
  exists: ['Déjà planifiée', 'bg-slate-100 text-slate-500'],
  imported: ['Déjà importée', 'bg-slate-100 text-slate-500'],
};

function renderGcalEvents() {
  const open = projects.filter((p) => p.status === 'en_cours')
    .sort((a, b) => a.clients.name.localeCompare(b.clients.name) || a.name.localeCompare(b.name));
  const options = (selected) => '<option value="">Choisir un projet…</option>' + open.map((p) =>
    `<option value="${p.id}" ${p.id === selected ? 'selected' : ''}>${esc(p.clients.name)} · ${esc(p.name)}</option>`).join('');
  const list = $('#gcal-events');
  list.innerHTML = gcalItems.map((it, i) => {
    const [label, cls] = GCAL_BADGE[it.status];
    const active = it.status === 'new' || it.status === 'complete';
    const target = it.taskId && tasks.find((t) => t.id === it.taskId);
    return `
      <li class="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 ${active ? '' : 'opacity-60'}">
        <input type="checkbox" class="chk" data-gcal-pick="${i}" ${it.picked ? 'checked' : ''} ${active ? '' : 'disabled'} aria-label="Importer ${esc(it.event.summary || 'cet événement')}" />
        <span class="w-32 shrink-0 whitespace-nowrap text-xs text-slate-600 tabular-nums">${it.slot.day} ${it.slot.start_time} · ${fmtH(it.slot.hours)}</span>
        <span class="min-w-0 flex-1 basis-40">
          <span class="block truncate text-sm font-medium">${esc(it.event.summary || 'Sans titre')}</span>
          <span class="block truncate text-xs text-slate-500">${esc(hostOf(it.link))}</span>
        </span>
        <span class="ml-auto flex min-w-0 max-w-full items-center gap-2">
        ${it.status === 'new' ? `<select data-gcal-project="${i}" aria-label="Projet de la réunion"
            class="min-w-0 max-w-[13rem] px-2 py-1 text-sm rounded-md bg-slate-50 border ${it.picked && !it.projectId ? 'border-red-300' : 'border-transparent'} focus:border-slate-300 focus:outline-none">${options(it.projectId)}</select>`
          : target ? `<span class="min-w-0 text-xs text-slate-500 truncate max-w-[13rem]">« ${esc(target.task_name)} »</span>` : ''}
        <span class="shrink-0 whitespace-nowrap text-[11px] font-medium rounded px-1.5 py-0.5 ${cls}">${label}</span>
        </span>
      </li>`;
  }).join('') || '<li class="px-3 py-3 text-sm text-slate-400">Aucune réunion avec un lien de visio cette semaine dans les agendas choisis.</li>';
  list.classList.remove('hidden');
  const n = gcalItems.filter((it) => it.picked).length;
  $('#gcal-import').disabled = !n;
  $('#gcal-import').textContent = n ? `Importer (${n})` : 'Importer';
  const counts = gcalItems.reduce((acc, it) => ({ ...acc, [it.status]: (acc[it.status] || 0) + 1 }), {});
  gcalStatus(gcalItems.length
    ? `${gcalItems.length} réunion${gcalItems.length > 1 ? 's' : ''} visio trouvée${gcalItems.length > 1 ? 's' : ''}`
      + (counts.imported || counts.exists ? ` (${(counts.imported || 0) + (counts.exists || 0)} déjà dans le planning)` : '') + '.'
    : '');
}

$('#gcal-events').addEventListener('change', (e) => {
  const pick = e.target.dataset.gcalPick;
  const proj = e.target.dataset.gcalProject;
  if (pick != null) gcalItems[pick].picked = e.target.checked;
  if (proj != null) gcalItems[proj].projectId = e.target.value;
  renderGcalEvents();
});

$('#gcal-import').addEventListener('click', async () => {
  const picked = gcalItems.filter((it) => it.picked);
  const missing = picked.filter((it) => it.status === 'new' && !it.projectId);
  if (missing.length) {
    renderGcalEvents();
    return gcalStatus(`Choisis le projet de ${missing.length > 1 ? `${missing.length} réunions` : 'la réunion'} encadrée${missing.length > 1 ? 's' : ''} en rouge.`, true);
  }
  const meetingLabel = [...labels].sort((a, b) => a.position - b.position).find((l) => l.is_meeting);
  const rows = picked.filter((it) => it.status === 'new').map((it) => {
    const p = projects.find((x) => x.id === it.projectId);
    return {
      project_id: p.id,
      client_name: p.clients.name,
      project_name: p.name,
      task_name: (it.event.summary || 'Réunion').trim(),
      estimated_hours: it.slot.hours,
      day_of_week: it.slot.day,
      is_completed: false,
      label_ids: [meetingLabel.id],
      start_time: it.slot.start_time,
      meeting_url: it.link,
      google_event_id: it.event.id,
    };
  });
  const completes = picked.filter((it) => it.status === 'complete');
  $('#gcal-import').disabled = true;
  gcalStatus('Import en cours…');
  try {
    for (const it of completes) {
      const patch = { meeting_url: it.link, google_event_id: it.event.id };
      await db.update(it.taskId, patch);
      Object.assign(tasks.find((t) => t.id === it.taskId), patch);
    }
    if (rows.length) tasks = tasks.concat(await db.insert(rows));
    const last = rows.at(-1)?.project_id;
    if (last) { try { localStorage.setItem(GCAL_PROJECT_KEY, last); } catch { /* stockage indisponible */ } }
    gcalDialog.close();
    render();
    toast([rows.length && `${rows.length} réunion${rows.length > 1 ? 's' : ''} importée${rows.length > 1 ? 's' : ''}`,
      completes.length && `${completes.length} complétée${completes.length > 1 ? 's' : ''}`].filter(Boolean).join(' · '));
  } catch (ex) {
    console.error(ex);
    $('#gcal-import').disabled = false;
    gcalStatus(ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message, true);
  }
});

const closeGcal = () => gcalDialog.close();
$('#gcal-close').addEventListener('click', closeGcal);
$('#gcal-cancel').addEventListener('click', closeGcal);
gcalDialog.addEventListener('click', (e) => { if (e.target === gcalDialog) closeGcal(); });

// ---------- Bloc-notes de la semaine (Lot 25) ----------
// Volet gauche masqué par défaut. Une note par semaine, enregistrée après une pause de saisie, au repli du volet,
// au changement de semaine et quand la page passe en arrière-plan. Un brouillon local protège la saisie tant
// qu'elle n'est pas enregistrée (réseau coupé, page fermée) : il est renvoyé à la connexion suivante.
const NOTE_DRAFT_KEY = 'planning_note_draft';
const notesPanel = $('#notes-panel');
const notesText = $('#notes-text');
let noteWeek = weekKey(new Date()); // semaine affichée
let noteDirty = false; // saisie pas encore enregistrée
let noteTimer = null;
let noteQueue = Promise.resolve(); // un enregistrement à la fois, dans l'ordre

const noteOf = (week) => notes.find((n) => n.week_start === week);
const notesOpen = () => notesPanel.dataset.open === 'true';
const RELATIVE_WEEK = { '-1': 'semaine dernière', 0: 'cette semaine', 1: 'semaine prochaine' };

function noteStatus(msg, error = false) {
  const el = $('#notes-status');
  el.textContent = msg;
  el.classList.toggle('text-red-700', error);
  el.classList.toggle('text-slate-500', !error);
}

function setNotesOpen(open) {
  notesPanel.dataset.open = String(open);
  notesPanel.classList.toggle('-translate-x-full', !open);
  $('#notes-body').inert = !open;
  $('#notes-tab').setAttribute('aria-expanded', String(open));
  $('#notes-tab').title = open ? 'Replier le bloc-notes' : 'Bloc-notes de la semaine';
  if (open) {
    renderNotes();
    notesText.focus();
  } else {
    saveNote();
  }
}

// « Reprendre la semaine précédente » : seulement sur une note vide, si la précédente a du contenu.
// « Suggérer des tâches » : dès que la note a du contenu.
function syncNoteActions() {
  const empty = !notesText.value.trim();
  const previous = noteOf(shiftWeek(noteWeek, -1))?.body ?? '';
  $('#notes-reuse').classList.toggle('hidden', !empty || !previous.trim());
  $('#notes-suggest').disabled = empty;
  $('#notes-claude').disabled = empty;
  renderNotesRecap(empty);
}

// ---- Projets les plus travaillés la semaine dernière (Lot 36) ----
// Proposés sur la note vide de la semaine en cours, tant qu'on ne les a pas ignorés pour cette semaine.
const RECAP_DISMISSED_KEY = 'planning_notes_recap_dismissed';
let recapDismissed = null;
try { recapDismissed = localStorage.getItem(RECAP_DISMISSED_KEY); } catch { /* stockage indisponible */ }
let recapRows = [];
let recapSig = '';

function renderNotesRecap(empty) {
  const current = weekOffset(noteWeek, weekKey(new Date())) === 0;
  recapRows = empty && current && recapDismissed !== noteWeek ? lastWeekProjects(tasks, history, weeks, projects, noteWeek) : [];
  $('#notes-recap').classList.toggle('hidden', !recapRows.length);
  const sig = recapRows.map((r) => `${r.key}:${r.hours}`).join('|');
  if (!recapRows.length || sig === recapSig) { if (!recapRows.length) recapSig = ''; return; }
  recapSig = sig;
  $('#notes-recap-list').innerHTML = recapRows.map((r, i) => `
    <li>
      <label class="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" class="chk" data-recap="${i}" checked />
        <span class="min-w-0 flex-1 truncate" title="${esc(`${r.client} · ${r.project}`)}">${esc(r.client)} · <span class="font-medium">${esc(r.project)}</span></span>
        <span class="shrink-0 text-xs tabular-nums text-slate-500">${fmtH(r.hours)}</span>
      </label>
    </li>`).join('');
  syncRecapInsert();
}

const syncRecapInsert = () => { $('#notes-recap-insert').disabled = !$('#notes-recap-list input:checked'); };

$('#notes-recap-list').addEventListener('change', syncRecapInsert);
$('#notes-recap-insert').addEventListener('click', () => {
  const picked = [...$('#notes-recap-list').querySelectorAll('input:checked')].map((i) => recapRows[+i.dataset.recap]);
  if (!picked.length) return;
  editNote(0, notesText.value.length, picked.map((r) => `- ${r.client} · ${r.project}`).join('\n') + '\n');
  notesText.focus();
});
$('#notes-recap-dismiss').addEventListener('click', () => {
  recapDismissed = noteWeek;
  try { localStorage.setItem(RECAP_DISMISSED_KEY, noteWeek); } catch { /* stockage indisponible */ }
  syncNoteActions();
  notesText.focus();
});

const weekTitle = (week) => `Semaine du ${new Date(`${week}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;

// En-tête de la semaine affichée ; le texte n'est remplacé que s'il n'y a pas de saisie en attente.
function renderNotes() {
  const offset = weekOffset(noteWeek, weekKey(new Date()));
  $('#notes-week').textContent = `${weekTitle(noteWeek)}${RELATIVE_WEEK[offset] ? ` · ${RELATIVE_WEEK[offset]}` : ''}`;
  $('#notes-today').classList.toggle('hidden', offset === 0);
  if (!noteDirty) notesText.value = noteOf(noteWeek)?.body ?? '';
  syncNoteActions();
}

function readDraft() {
  try { return JSON.parse(localStorage.getItem(NOTE_DRAFT_KEY)); } catch { return null; }
}
function keepDraft() {
  try { localStorage.setItem(NOTE_DRAFT_KEY, JSON.stringify({ week: noteWeek, body: notesText.value, at: new Date().toISOString() })); } catch { /* stockage indisponible */ }
}
function dropDraft(week, body) {
  const draft = readDraft();
  if (draft?.week !== week || draft.body !== body) return;
  try { localStorage.removeItem(NOTE_DRAFT_KEY); } catch { /* stockage indisponible */ }
}

const noteError = (ex) => (ex instanceof TypeError
  ? 'Hors ligne : notes gardées sur cet appareil, nouvel essai dans un instant.'
  : /week_notes/.test(ex.message) && /404|schema cache/.test(ex.message)
    ? 'Bloc-notes pas encore installé : exécute supabase/lot-25-bloc-notes.sql dans Supabase.'
    : `Notes non enregistrées : ${ex.message}`);

// Enregistre la saisie en attente ; la promesse renvoyée ne rejette jamais (l'erreur s'affiche sous la note).
function saveNote({ keepalive = false } = {}) {
  clearTimeout(noteTimer);
  if (!noteDirty) return noteQueue;
  const row = { week_start: noteWeek, body: notesText.value, updated_at: new Date().toISOString() };
  noteDirty = false;
  noteStatus('Enregistrement…');
  noteQueue = noteQueue.then(async () => {
    try {
      const [saved] = await db.saveNote(row, { keepalive });
      notes = notes.filter((n) => n.week_start !== row.week_start).concat(saved);
      dropDraft(row.week_start, row.body);
      if (!noteDirty) noteStatus(`Enregistré à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`);
    } catch (ex) {
      console.error(ex);
      if (row.week_start === noteWeek && !noteDirty) {
        noteDirty = true;
        noteTimer = setTimeout(saveNote, 15000);
      }
      noteStatus(noteError(ex), true);
    }
  });
  return noteQueue;
}

// Brouillon d'une saisie interrompue : renvoyé s'il est plus récent que la note enregistrée.
async function restoreDraft() {
  const draft = readDraft();
  if (!draft?.week) return;
  const saved = noteOf(draft.week);
  if (!saved || (saved.body !== draft.body && new Date(draft.at) > new Date(saved.updated_at))) {
    try {
      const [row] = await db.saveNote({ week_start: draft.week, body: draft.body, updated_at: draft.at });
      notes = notes.filter((n) => n.week_start !== draft.week).concat(row);
      if (draft.week === noteWeek && !noteDirty) renderNotes();
    } catch (ex) { console.error(ex); return; } // le brouillon reste pour la prochaine fois
  }
  dropDraft(draft.week, draft.body);
}

async function showNoteWeek(week) {
  await saveNote();
  if (noteDirty) return; // enregistrement impossible : on reste sur la semaine en cours de saisie
  noteWeek = week;
  noteStatus('');
  renderNotes();
  notesText.focus();
}

// Remplace la sélection du bloc-notes : execCommand garde l'annulation (Ctrl+Z) du navigateur, setRangeText en repli.
function editNote(from, to, insert) {
  notesText.setSelectionRange(from, to);
  const done = insert ? document.execCommand('insertText', false, insert) : document.execCommand('delete');
  if (!done) {
    notesText.setRangeText(insert, from, to, 'end');
    notesText.dispatchEvent(new Event('input'));
  }
}

notesText.addEventListener('input', () => {
  noteDirty = true;
  keepDraft();
  syncNoteActions();
  noteStatus('Modifications en cours…');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(saveNote, 800);
});

// Entrée sur une ligne de liste : la puce continue (ou s'arrête sur une puce vide).
notesText.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  if (notesText.selectionStart !== notesText.selectionEnd) return;
  const edit = continueList(notesText.value, notesText.selectionStart);
  if (!edit) return;
  e.preventDefault();
  editNote(edit.from, edit.to, edit.insert);
});

notesPanel.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !notesOpen()) return;
  e.preventDefault();
  setNotesOpen(false);
  $('#notes-tab').focus();
});
$('#notes-tab').addEventListener('click', () => setNotesOpen(!notesOpen()));
$('#notes-close').addEventListener('click', () => { setNotesOpen(false); $('#notes-tab').focus(); });
$('#notes-prev').addEventListener('click', () => showNoteWeek(shiftWeek(noteWeek, -1)));
$('#notes-next').addEventListener('click', () => showNoteWeek(shiftWeek(noteWeek, 1)));
$('#notes-today').addEventListener('click', () => showNoteWeek(weekKey(new Date())));
$('#notes-reuse').addEventListener('click', () => {
  editNote(0, notesText.value.length, noteOf(shiftWeek(noteWeek, -1))?.body ?? '');
  notesText.focus();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveNote({ keepalive: true });
});

// ---------- Suggestions de tâches tirées du bloc-notes (Lot 26) ----------
// Analyse locale de la note (noteSuggestions, sans service externe ni coût), propositions vérifiées
// (reviewSuggestions) puis validées une par une : nouvelles tâches (sas, ou jour choisi) et tâches du sas à planifier.
// Une ligne d'action sans projet reconnu est proposée décochée, projet à choisir.
const suggestDialog = $('#suggest-dialog');
let suggItems = []; // propositions vérifiées + choix en cours (retenue, nom, projet, heures, jour)

const SUGG_BADGE = {
  new: ['Nouvelle tâche', 'bg-emerald-50 text-emerald-700'],
  plan: ['Dans le sas', 'bg-blue-50 text-blue-700'],
  planned: ['Déjà planifiée', 'bg-slate-100 text-slate-500'],
};
const SUGG_FIELD = 'px-2 py-1 text-sm rounded-md bg-slate-50 border border-transparent focus:bg-white focus:border-slate-300 focus:outline-none';

function suggestStatus(msg, { error = false } = {}) {
  const el = $('#suggest-status');
  el.textContent = msg;
  el.classList.toggle('text-red-700', error);
  el.classList.toggle('text-slate-600', !error);
}

function openSuggestions() {
  const note = notesText.value.trim();
  if (!note) return;
  saveNote();
  const { suggestions, unmatched } = noteSuggestions(note, projects, tasks);
  const orphans = unmatched.flatMap((line) => {
    // « Globex : kakémono » : ce qui précède les deux-points est le nom inconnu, pas une tâche.
    const [head, ...tail] = line.replace(/^\s*(?:[-*•]|\d{1,3}[.)])\s+/, '').split(':');
    const unknown = tail.length && head.trim() ? head.trim() : '';
    return lineActions(unknown ? tail.join(':') : line, []).map((a) => ({
      kind: 'new', taskId: '', projectId: '', newClient: '', newProject: '', task_name: a.name, hours: a.hours || 1, day: a.day, excerpt: line,
      reason: unknown ? `« ${unknown} » ne correspond à aucun client ni projet : choisis le projet pour retenir la tâche`
        : 'Aucun projet reconnu : choisis-le pour retenir la tâche',
      picked: false,
    }));
  });
  showSuggestions(suggestions, orphans);
}

// Propositions brutes (analyse locale ou réponse de Claude) vérifiées puis affichées pour validation.
function showSuggestions(raw, extra = []) {
  suggItems = reviewSuggestions(raw, projects, tasks).map((it) => ({ ...it, picked: it.kind !== 'planned' })).concat(extra);
  $('#suggest-week').textContent = `D’après le bloc-notes de la ${weekTitle(noteWeek).toLowerCase()}`;
  suggestDialog.showModal();
  setSuggestPlanning(false);
  renderSuggestions();
}

function renderSuggestions() {
  const byName = (a, b) => a.clients.name.localeCompare(b.clients.name) || a.name.localeCompare(b.name);
  const open = projects.filter((p) => p.status === 'en_cours').sort(byName);
  const projectOptions = (it) => {
    const current = projects.find((p) => p.id === it.projectId);
    const choices = current && current.status !== 'en_cours' ? [current, ...open] : open;
    const first = it.newProject
      ? `<option value="" ${it.projectId ? '' : 'selected'}>+ Nouveau projet : ${esc(it.newClient || DEFAULT_CLIENT)} · ${esc(it.newProject)}</option>`
      : it.projectId ? '' : '<option value="">Choisir un projet…</option>';
    return first + choices.map((p) => `<option value="${p.id}" ${p.id === it.projectId ? 'selected' : ''}>${esc(p.clients.name)} · ${esc(p.name)}${p.status !== 'en_cours' ? ' (archivé : sera rouvert)' : ''}</option>`).join('');
  };
  const dayOptions = (it) => (it.kind === 'new' ? `<option value="" ${it.day ? '' : 'selected'}>Sas d’attente</option>` : '')
    + DAYS.map((d) => `<option ${d === it.day ? 'selected' : ''}>${d}</option>`).join('');
  // Quatre cellules par ligne (projet, heures, jour, statut), alignées sous les en-têtes quand la liste est assez large.
  const head = `<li class="sugg-head gap-x-3 px-3 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-medium uppercase tracking-wide text-slate-500" aria-hidden="true">
      <span></span><span>Tâche</span><span>Projet</span><span>Heures</span><span>Jour</span><span>Statut</span></li>`;
  $('#suggest-list').innerHTML = suggItems.length ? head + suggItems.map((it, i) => {
    const [label, cls] = SUGG_BADGE[it.kind];
    const p = projects.find((x) => x.id === it.projectId);
    const active = it.kind !== 'planned';
    const origin = [it.excerpt && `« ${esc(it.excerpt)} »`, it.reason && `<span class="text-slate-400">${esc(it.reason)}</span>`].filter(Boolean).join(' ');
    return `
      <li class="sugg-row flex flex-wrap items-start gap-x-3 gap-y-2 px-3 py-2.5 ${active ? '' : 'opacity-60'}">
        <input type="checkbox" class="chk mt-2" data-sugg-pick="${i}" ${it.picked ? 'checked' : ''} ${active ? '' : 'disabled'} aria-label="Retenir « ${esc(it.task_name)} »" />
        <div class="min-w-0 flex-1 basis-56">
          ${it.kind === 'new'
            ? `<input data-sugg-name="${i}" value="${esc(it.task_name)}" maxlength="200" autocomplete="off" aria-label="Nom de la tâche" class="w-full ${SUGG_FIELD} font-medium" />`
            : `<p class="px-2 py-1 text-sm font-medium break-words">${esc(it.task_name)}</p>`}
          ${origin ? `<p class="mt-0.5 px-2 text-xs text-slate-500 break-words">${origin}</p>` : ''}
        </div>
        <div class="sugg-ctl flex flex-wrap items-center gap-2 sm:ml-auto">
          ${it.kind === 'new'
            ? `<select data-sugg-project="${i}" aria-label="Projet" class="min-w-0 max-w-[16rem] ${SUGG_FIELD}">${projectOptions(it)}</select>
               <input data-sugg-hours="${i}" type="number" min="0" step="0.25" value="${it.hours}" aria-label="Heures" title="Heures" class="w-20 ${SUGG_FIELD}" />`
            : `<span class="min-w-0 max-w-[16rem] truncate px-2 py-1 text-sm text-slate-600" title="${p ? `${esc(p.clients.name)} · ${esc(p.name)}` : ''}">${p ? `${esc(p.clients.name)} · ${esc(p.name)}` : ''}</span>
               <span class="px-2 py-1 text-sm text-slate-600 tabular-nums">${fmtH(it.hours)}</span>`}
          ${active ? `<select data-sugg-day="${i}" aria-label="Destination" class="${SUGG_FIELD}">${dayOptions(it)}</select>` : `<span class="px-2 py-1 text-sm text-slate-600">${esc(it.day)}</span>`}
          <span class="justify-self-start shrink-0 whitespace-nowrap text-[11px] font-medium rounded px-1.5 py-0.5 ${cls}">${label}</span>
        </div>
      </li>`;
  }).join('') : '<li class="px-3 py-3 text-sm text-slate-400">Aucune tâche à proposer.</li>';
  $('#suggest-list').classList.remove('hidden');
  const count = (kind) => suggItems.filter((it) => it.kind === kind).length;
  const s = (n) => (n > 1 ? 's' : '');
  const parts = [
    count('new') && `${count('new')} nouvelle${s(count('new'))} tâche${s(count('new'))}`,
    count('plan') && `${count('plan')} à planifier`,
    count('planned') && `${count('planned')} déjà planifiée${s(count('planned'))}`,
  ].filter(Boolean);
  suggestStatus(parts.length ? `${parts.join(' · ')}. Coche ce que tu retiens, ajuste si besoin, puis applique.`
    : 'Aucune tâche reconnue. Cite le client ou le projet sur la ligne (ex. « Acme · Refonte site : maquettes, devis jeudi 2h »).');
  syncSuggestApply();
}

function syncSuggestApply() {
  const n = suggItems.filter((it) => it.picked && it.kind !== 'planned').length;
  $('#suggest-apply').disabled = !n;
  $('#suggest-apply').textContent = n ? `Appliquer (${n})` : 'Appliquer';
  renderSuggestPlanning();
}

// Planning de la semaine (Lot 34) : lecture seule, avec l'effet des suggestions retenues en couleur.
let suggPlanningOpen = false;

function renderSuggestPlanning() {
  if (!suggPlanningOpen) return;
  $('#suggest-planning-title').textContent = `Planning · ${weekTitle(noteWeek).toLowerCase()}`;
  const line = (cls, time, text, hours) => `
    <li class="flex items-baseline gap-2 rounded px-1.5 py-1 text-xs ${cls}">
      <span class="min-w-0 flex-1 break-words">${time ? `<span class="tabular-nums text-slate-500">${esc(time)}</span> ` : ''}${text}</span>
      <span class="shrink-0 tabular-nums text-slate-500">${fmtH(hours)}</span>
    </li>`;
  $('#suggest-planning-days').innerHTML = planningPreview(tasks, suggItems, labels).map((d) => {
    const rows = d.existing.map((t) => line(t.is_completed ? 'bg-white text-slate-400 line-through' : 'bg-white',
      t.start_time ? t.start_time.slice(0, 5).replace(':', 'h') : '',
      `${esc(taskClient(t))} · ${esc(t.task_name)}`, t.estimated_hours))
      .concat(d.added.map((s) => {
        const p = projects.find((x) => x.id === s.projectId);
        const owner = p ? p.clients.name : s.newClient || s.newProject || '';
        return line(s.kind === 'plan' ? 'bg-blue-50 text-blue-900' : 'bg-emerald-50 text-emerald-900', '',
          `+ ${owner ? `${esc(owner)} · ` : ''}${esc(s.task_name.trim() || 'Sans nom')}`, s.hours);
      }));
    return `
      <section>
        <h4 class="flex items-baseline justify-between px-1 pb-1 text-xs font-semibold"><span>${d.day}</span>
          <span class="font-medium tabular-nums text-slate-500">${fmtH(d.hours)}</span></h4>
        <ul class="space-y-0.5">${rows.join('') || '<li class="px-1.5 py-1 text-xs text-slate-400">Rien de prévu</li>'}</ul>
      </section>`;
  }).join('');
}

function setSuggestPlanning(open) {
  suggPlanningOpen = open;
  $('#suggest-planning-panel').classList.toggle('hidden', !open);
  $('#suggest-planning').setAttribute('aria-expanded', String(open));
  $('#suggest-planning').textContent = open ? 'Masquer le planning' : 'Voir le planning';
  suggestDialog.classList.toggle('max-w-4xl', !open);
  suggestDialog.classList.toggle('max-w-7xl', open);
  renderSuggestPlanning();
}
$('#suggest-planning').addEventListener('click', () => setSuggestPlanning(!suggPlanningOpen));

// Saisies dans la liste : mises à jour sur place (pas de nouveau rendu, le focus reste dans le champ).
function onSuggestEdit(e) {
  const { suggPick, suggName, suggProject, suggHours, suggDay } = e.target.dataset;
  const it = suggItems[suggPick ?? suggName ?? suggProject ?? suggHours ?? suggDay];
  if (!it) return;
  if (suggPick != null) it.picked = e.target.checked;
  if (suggName != null) it.task_name = e.target.value;
  if (suggProject != null) it.projectId = e.target.value;
  if (suggHours != null) it.hours = e.target.value;
  if (suggDay != null) it.day = e.target.value;
  syncSuggestApply();
}
$('#suggest-list').addEventListener('input', onSuggestEdit);
$('#suggest-list').addEventListener('change', onSuggestEdit);

$('#suggest-apply').addEventListener('click', async () => {
  const picked = suggItems.filter((it) => it.picked && it.kind !== 'planned');
  const creations = picked.filter((it) => it.kind === 'new');
  const plans = picked.filter((it) => it.kind === 'plan');
  try {
    creations.forEach((it) => {
      if (!it.task_name.trim()) throw new Error('Une tâche retenue n’a pas de nom.');
      if (!it.projectId && !it.newProject) throw new Error(`Choisis le projet de « ${it.task_name.trim()} ».`);
      it.estimated_hours = parseOptionalHours(it.hours) ?? 0;
    });
  } catch (ex) { suggestStatus(ex.message, { error: true }); return; }
  $('#suggest-apply').disabled = true;
  suggestStatus('Enregistrement…');
  try {
    if (creations.length) {
      const rows = [];
      for (const it of creations) {
        const project = it.projectId ? projects.find((p) => p.id === it.projectId) : await ensureProject(it.newClient, it.newProject);
        await reopenIfArchived(project);
        rows.push({
          project_id: project.id, client_name: project.clients.name, project_name: project.name, task_name: it.task_name.trim(),
          estimated_hours: it.estimated_hours, day_of_week: it.day || null, is_completed: false, label_ids: [],
        });
      }
      tasks = tasks.concat(await db.insert(rows));
      suggItems = suggItems.filter((it) => !creations.includes(it)); // déjà créées : pas de doublon si la suite échoue
    }
    for (const day of DAYS) {
      const batch = plans.filter((it) => it.day === day);
      if (!batch.length) continue;
      const ids = batch.map((it) => it.taskId);
      await api('tasks', `?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { day_of_week: day, group_rank: null } });
      tasks.forEach((t) => { if (ids.includes(t.id)) Object.assign(t, { day_of_week: day, group_rank: null }); });
      suggItems = suggItems.filter((it) => !batch.includes(it));
    }
    suggestDialog.close();
    render();
    const toSas = creations.filter((it) => !it.day).length;
    toast([
      creations.length && `${plural(creations.length, 'tâche')} créée${creations.length > 1 ? 's' : ''}${toSas ? ` (${toSas} dans le sas)` : ''}`,
      plans.length && `${plural(plans.length, 'tâche')} planifiée${plans.length > 1 ? 's' : ''}`,
    ].filter(Boolean).join(' · '));
  } catch (ex) {
    console.error(ex);
    render();
    renderSuggestions();
    suggestStatus(ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message, { error: true });
  }
});

$('#notes-suggest').addEventListener('click', openSuggestions);
const closeSuggest = () => suggestDialog.close();
$('#suggest-close').addEventListener('click', closeSuggest);
$('#suggest-cancel').addEventListener('click', closeSuggest);
suggestDialog.addEventListener('click', (e) => { if (e.target === suggestDialog) closeSuggest(); });

// ---------- Copier pour Claude (Lot 28) ----------
// La note, les projets et les tâches sont copiés avec des consignes ; l'utilisateur les colle dans sa conversation
// Claude (abonnement, sans API), puis recolle la réponse JSON, affichée dans la fenêtre des suggestions.
const CLAUDE_URL_KEY = 'planning_claude_url';
const CLAUDE_REFS_KEY = 'planning_claude_refs'; // codes P…/T… du dernier texte copié : gardés si la page est rechargée
const CLAUDE_DEFAULT_URL = 'https://claude.ai/new';
const claudeDialog = $('#claude-dialog');
let claudeRefs = null;

function claudeUrl() {
  try { return localStorage.getItem(CLAUDE_URL_KEY) || CLAUDE_DEFAULT_URL; } catch { return CLAUDE_DEFAULT_URL; }
}

function storedClaudeRefs() {
  try { return JSON.parse(localStorage.getItem(CLAUDE_REFS_KEY)); } catch { return null; }
}

async function copyForClaude() {
  const note = notesText.value.trim();
  if (!note) return;
  saveNote();
  const { text, refs } = claudePrompt(note, weekTitle(noteWeek).toLowerCase(), projects, tasks);
  claudeRefs = refs;
  try { localStorage.setItem(CLAUDE_REFS_KEY, JSON.stringify(refs)); } catch { /* stockage indisponible */ }
  let copied = true;
  try { await navigator.clipboard.writeText(text); } catch { copied = false; }
  // Presse-papiers refusé : le texte est affiché à part, sélectionné, pour une copie manuelle.
  $('#claude-manual').classList.toggle('hidden', copied);
  $('#claude-prompt').value = copied ? '' : text;
  if (!copied) $('#claude-prompt').select();
  const status = $('#claude-copied');
  status.textContent = copied ? '✓ Texte copié dans le presse-papiers.' : 'Copie automatique impossible : copie le texte surligné ci-dessous.';
  status.classList.toggle('text-red-700', !copied);
  status.classList.toggle('text-slate-500', copied);
}

async function openClaude() {
  if (!notesText.value.trim()) return;
  $('#claude-url').value = claudeUrl();
  $('#claude-open').href = claudeUrl();
  $('#claude-reply').value = '';
  $('#claude-error').classList.add('hidden');
  claudeDialog.showModal();
  await copyForClaude();
}

// Lien de la conversation : validé et mémorisé à chaque saisie ; « Ouvrir » suit le dernier lien valide.
$('#claude-url').addEventListener('input', (e) => {
  let url = '';
  try { url = normalizeUrl(e.target.value); } catch { /* lien incomplet pendant la saisie */ }
  $('#claude-open').href = url || CLAUDE_DEFAULT_URL;
  try {
    if (url) localStorage.setItem(CLAUDE_URL_KEY, url);
    else if (!e.target.value.trim()) localStorage.removeItem(CLAUDE_URL_KEY);
  } catch { /* stockage indisponible */ }
});

$('#claude-copy').addEventListener('click', copyForClaude);

$('#claude-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('#claude-error');
  err.classList.add('hidden');
  try {
    const refs = claudeRefs ?? storedClaudeRefs();
    if (!refs) throw new Error('Clique d’abord sur « Recopier le texte » et envoie-le à Claude : sa réponse s’appuie sur ce texte.');
    const raw = parseClaudeReply($('#claude-reply').value, refs);
    claudeDialog.close();
    showSuggestions(raw);
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove('hidden');
  }
});

$('#notes-claude').addEventListener('click', openClaude);
$('#claude-close').addEventListener('click', () => claudeDialog.close());
$('#claude-cancel').addEventListener('click', () => claudeDialog.close());
claudeDialog.addEventListener('click', (e) => { if (e.target === claudeDialog) claudeDialog.close(); });

// Journal des mises à jour + suivi par lot (skill mdui-onboarding-overlays)
const changelogDialog = $('#changelog');
const LATEST = CHANGELOG[0].version;
$('#build-info').textContent = buildLabel(LATEST, window.BUILD?.commit);
const TYPE_LABEL = { majeure: 'Majeure', mineure: 'Mineure', patch: 'Patch' };

function seenVersion() {
  try { return localStorage.getItem(SEEN_KEY); } catch { return null; }
}

function highlightLot(lot) {
  $('#lot-highlight').textContent = lot ? `[data-lot="${lot}"]{outline:2px solid #f59e0b;outline-offset:3px;border-radius:8px}` : '';
}

function renderChangelog() {
  $('#changelog-list').innerHTML = CHANGELOG.map((c) => `
    <li class="border border-slate-200 rounded-lg p-3">
      <div class="flex items-center gap-2 text-sm">
        <span class="font-semibold">v${c.version}</span>
        <span class="text-[11px] font-medium rounded px-1.5 py-0.5 ${c.type === 'majeure' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}">${TYPE_LABEL[c.type]}</span>
        <span class="text-xs text-slate-500 ml-auto">${esc(c.lot)}${c.date ? ` · ${esc(c.date)}` : ''}</span>
      </div>
      <ul class="mt-2 text-sm text-slate-700 list-disc pl-5 space-y-1">${c.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
      ${c.tour ? `<button class="mt-3 text-sm font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 transition" data-replay="${esc(c.tour)}">Rejouer le tutoriel</button>` : ''}
    </li>`).join('');
  const lots = [...new Set(CHANGELOG.map((c) => c.lot))];
  $('#lot-select').innerHTML = '<option value="">Aucun</option>' + lots.map((l) => `<option>${esc(l)}</option>`).join('');
}

$('#open-changelog').addEventListener('click', () => {
  changelogDialog.showModal();
  try { localStorage.setItem(SEEN_KEY, LATEST); } catch { /* stockage indisponible */ }
  $('#changelog-dot').classList.add('hidden');
});
$('#close-changelog').addEventListener('click', () => changelogDialog.close());
changelogDialog.addEventListener('click', (e) => { if (e.target === changelogDialog) changelogDialog.close(); });
$('#lot-select').addEventListener('change', (e) => highlightLot(e.target.value));
$('#changelog-dot').classList.toggle('hidden', seenVersion() === LATEST);
renderChangelog();

// ---------- Tutoriel pas-à-pas (skill mdui-onboarding-overlays) ----------
const TOUR_KEY = 'planning_tour_done';
const TOURS = {
  'onboarding-v1': {
    steps: [
      { id: 'add', targetSelector: '#add-form', placement: 'bottom', lot: 'Lot 1',
        title: 'Ajouter une tâche',
        content: 'Renseigne le client, le projet, la tâche et les heures, puis choisis un jour. Avec « Sas d’attente », on te propose le projet dans lequel la ranger.' },
      { id: 'notes', targetSelector: '#notes-tab', placement: 'bottom', lot: 'Lot 25',
        title: 'Bloc-notes de la semaine',
        content: 'En début de semaine, déplie le bloc-notes depuis cette pastille : une carte propose les projets les plus travaillés la semaine dernière, à insérer d’un clic, puis liste les projets prévus. La note s’enregistre toute seule, une par semaine. « Suggérer des tâches » propose ensuite les tâches à créer dans le sas ou à planifier, que tu valides une par une, avec un aperçu du planning de la semaine ; « Copier pour Claude » fait analyser la note dans ta conversation Claude.' },
      { id: 'already-spent', targetSelector: '#add-form [data-spent-fields]', placement: 'bottom', lot: 'Lot 39',
        title: 'Temps déjà passé',
        content: 'Pour noter un travail déjà fait, coche « Temps déjà passé » : la tâche arrive cochée dans le planning. Indique le temps réellement passé, ou laisse vide pour compter les heures prévues. Impossible dans le sas ou avec une répétition.' },
      { id: 'add-group', targetSelector: '#add-form [data-add-group]', placement: 'bottom', lot: 'Lot 42',
        title: 'Ajouter une séance à un groupe',
        content: 'Quand le projet saisi a des groupes ouverts, choisis-en un ici : la tâche devient une séance du groupe et reprend son nom. La page du projet liste ses groupes, ouverts et clos.' },
      { id: 'labels', targetSelector: '#add-form [data-label-picker]', placement: 'bottom', lot: 'Lot 14',
        title: 'Étiquettes et réunions',
        content: 'Coche une ou plusieurs étiquettes : la carte prend la teinte de la plus prioritaire. Avec « Réunion », indique l’heure et le lien du salon : la carte affiche l’heure et un bouton « Rejoindre ». Les étiquettes se gèrent dans Réglages.' },
      { id: 'recurrence', targetSelector: '#add-form [data-recurrence-fields]', placement: 'bottom', lot: 'Lot 15',
        title: 'Tâches récurrentes',
        content: 'Choisis « Chaque semaine » ou « Chaque mois » (ex. le 1ᵉʳ mardi) : « Nouvelle Semaine » recréera la tâche quand il le faut. Une occurrence hebdomadaire non faite reste sur son jour. Les séries se retrouvent dans Réglages.' },
      { id: 'board', targetSelector: '#board', placement: 'bottom', lot: 'Lot 1',
        title: 'Le planning de la semaine',
        content: 'Glisse les cartes d’un jour à l’autre, ou un conteneur par son en-tête pour réordonner la journée. Survole une carte pour la dupliquer (⧉), la modifier (✎) ou la renvoyer dans le sas (×), et coche-la une fois terminée : elle passe sous les tâches à faire.' },
      { id: 'continue', targetSelector: '#board [data-continue]', placement: 'bottom', lot: 'Lot 40',
        title: 'Temps passé, travail pas fini',
        content: 'Sur une tâche cochée, « À poursuivre » la range dans un groupe du projet : un nouveau, ou un groupe encore ouvert. Ses séances portent ensuite une pastille au nom du groupe ; au survol, le rang de la séance et le temps cumulé. Dupliquer (⧉) une séance ajoute la copie au même groupe.' },
      { id: 'week-zone', targetSelector: '#week-zone-panel', placement: 'top', lot: 'Lot 38',
        title: 'La zone « Cette semaine »',
        content: 'Pour une tâche prévue cette semaine sans jour précis : choisis « Semaine (sans jour) » dans la liste des jours, ou glisse-la ici depuis un jour ou le sas. Un clic sur la barre déplie la zone ; elle s’ouvre aussi toute seule pendant un glissement.' },
      { id: 'synthese', targetSelector: '#planning-mode', placement: 'bottom', lot: 'Lot 35',
        title: 'La synthèse de la semaine',
        content: 'Bascule sur « Synthèse » pour relire la semaine en prise de notes : clients puis projets, du plus urgent au moins urgent, avec leurs tâches, leurs heures et leurs commentaires. « Jours » revient au planning en colonnes.' },
      { id: 'comments', targetSelector: '#board [data-comment-form]', placement: 'bottom', lot: 'Lot 20',
        title: 'Notes et points à traiter',
        content: 'Écris directement sur une carte (Entrée pour l’ajouter) : c’est une simple note. Active « À traiter » pour créer un point à cocher ; le compteur ambre indique ceux qui restent à traiter. Les liens du projet s’affichent sur la carte, le bouton « Liens » les masque.' },
      { id: 'waiting', targetSelector: '#waiting', placement: 'top', lot: 'Lot 22',
        title: 'Le sas d’attente',
        content: 'Les projets en cours sans tâche cette semaine attendent ici, avec leurs tâches rangées et leur temps effectif face au temps estimé. Glisse un projet sur un jour pour le planifier, ou clique sur son nom pour ouvrir sa page, ou sur « + Projet » pour en créer un.' },
      { id: 'sas-groups', targetSelector: '#waiting .taskgroup', placement: 'top', lot: 'Lot 41',
        title: 'Les groupes de tâches',
        content: 'Un groupe ouvert reste dans le sas avec ses séances faites et son temps passé. Glisse-le sur un jour pour ajouter une séance ; « Clore » le retire du sas quand le travail est terminé.' },
      { id: 'sas-search', targetSelector: '#sas-search', placement: 'top', lot: 'Lot 9',
        title: 'Recherche rapide',
        content: 'Tape un client ou un projet pour filtrer le sas et ouvrir sa fiche d’un clic (Entrée ouvre le premier résultat). Le bouton Clients regroupe le sas par client.' },
      { id: 'history', targetSelector: '#tab-history', placement: 'bottom', lot: 'Lot 21',
        title: 'L’historique des semaines',
        content: 'Chaque « Nouvelle Semaine » enregistre ici la semaine close : tâches terminées et reportées, temps par client, et commentaires restés non traités. Le bouton ⧉ d’une tâche la duplique dans le sas d’attente de la semaine active. L’interrupteur « Par projet » affiche le temps passé par projet, par client et par semaine, avec des graphiques.' },
      { id: 'clients', targetSelector: '#tab-clients', placement: 'bottom', lot: 'Lot 8',
        title: 'Les clients',
        content: 'Chaque client a sa fiche : logo, site web et projets rattachés. Dans le détail d’un projet, ajoute l’année, le devis et des liens d’accès rapide.' },
      { id: 'archives', targetSelector: '#tab-archives', placement: 'bottom', lot: 'Lot 24',
        title: 'Les archives',
        content: 'Les projets archivés depuis le sas sont rangés dans cet onglet ; tu peux les rouvrir à tout moment. Une tâche terminée peut aussi être « consignée » avec son temps passé : elle apparaît ici tout de suite. Chaque élément des archives peut être supprimé définitivement.' },
      { id: 'settings', targetSelector: '#tab-settings', placement: 'bottom', lot: 'Lot 13',
        title: 'Les réglages',
        content: 'Définis ici les types de projet par défaut et leur ordre. Ils sont proposés en premier dans le détail d’un projet, avant les types saisis librement.' },
      { id: 'new-week', targetSelector: '#new-week', placement: 'bottom', lot: 'Lot 33',
        title: 'Nouvelle semaine',
        content: 'Les tâches terminées sont archivées (le temps passé est conservé) et la semaine est enregistrée dans l’onglet Historique. Un écran te laisse ensuite choisir un jour pour chaque tâche restante, ou la renvoyer dans le sas ; les récurrences hebdomadaires gardent leur jour.' },
      { id: 'gcal', targetSelector: '#import-gcal', placement: 'bottom', lot: 'Lot 19',
        title: 'Google Agenda',
        content: 'Importe les réunions visio de la semaine depuis ton agenda : tu valides chaque réunion et son projet ; une réunion déjà saisie au même créneau reçoit simplement son lien.' },
      { id: 'changelog', targetSelector: '#open-changelog', placement: 'bottom', lot: 'Lot 5',
        title: 'Journal des mises à jour',
        content: 'Retrouve ici les nouveautés de chaque version, surligne celles d’un lot, et rejoue ce tutoriel quand tu veux.' },
    ],
  },
};

const tourEl = $('#tour');
const tourSpot = $('#tour-spot');
const tourCard = $('#tour-card');
let tour = null; // { id, steps, index, opener }

function tourDone(id) {
  try { localStorage.setItem(TOUR_KEY, id); } catch { /* stockage indisponible */ }
}

function tourSeen(id) {
  try { return localStorage.getItem(TOUR_KEY) === id; } catch { return false; }
}

function startTour(id, { force = false } = {}) {
  const def = TOURS[id];
  if (!def || tour || (!force && tourSeen(id))) return;
  if (currentRoute() !== 'planning') { location.hash = '#planning'; route(); } // les cibles sont sur la vue Planning
  if (changelogDialog.open) changelogDialog.close();
  tour = { id, steps: def.steps, index: 0, opener: document.activeElement };
  tourEl.classList.remove('hidden');
  showTourStep(0, 1);
}

function endTour() {
  if (!tour) return;
  tourDone(tour.id);
  tourEl.classList.add('hidden');
  tour.opener?.focus?.();
  tour = null;
}

// Affiche l'étape `i` ; `dir` (+1/-1) sert à sauter les cibles absentes ou masquées.
function showTourStep(i, dir) {
  while (tour.steps[i]) {
    const el = document.querySelector(tour.steps[i].targetSelector);
    if (el && el.getClientRects().length) break;
    i += dir;
  }
  if (!tour.steps[i]) return dir > 0 ? endTour() : showTourStep(0, 1);
  tour.index = i;
  const step = tour.steps[i];
  const last = i === tour.steps.length - 1;
  $('#tour-lot').textContent = step.lot || '';
  $('#tour-title').textContent = step.title;
  $('#tour-content').textContent = step.content;
  $('#tour-progress').textContent = `Étape ${i + 1} / ${tour.steps.length}`;
  $('#tour-prev').disabled = i === 0;
  $('#tour-next').textContent = last ? 'Terminer' : 'Suivant';
  $('#tour-skip').classList.toggle('hidden', last);
  document.querySelector(step.targetSelector).scrollIntoView({ block: 'center', behavior: 'instant' });
  positionTour();
  $('#tour-next').focus();
}

// Spotlight sur la cible + carte ancrée avec repli si elle déborde de l'écran.
function positionTour() {
  if (!tour) return;
  const step = tour.steps[tour.index];
  const el = document.querySelector(step.targetSelector);
  if (!el) return;
  const pad = 6;
  const r = el.getBoundingClientRect();
  Object.assign(tourSpot.style, {
    top: `${r.top - pad}px`, left: `${r.left - pad}px`,
    width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px`,
  });
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cw = tourCard.offsetWidth;
  const ch = tourCard.offsetHeight;
  const gap = 14;
  const fitsBelow = r.bottom + pad + gap + ch <= vh - 8;
  const fitsAbove = r.top - pad - gap - ch >= 8;
  let top;
  if (step.placement === 'top' && fitsAbove) top = r.top - pad - gap - ch;
  else if (fitsBelow) top = r.bottom + pad + gap;
  else if (fitsAbove) top = r.top - pad - gap - ch;
  else top = Math.max(8, vh - ch - 16); // cible trop grande : carte collée en bas de l'écran
  const left = Math.min(Math.max(8, r.left), Math.max(8, vw - cw - 8));
  tourCard.style.top = `${top}px`;
  tourCard.style.left = `${left}px`;
}

$('#tour-next').addEventListener('click', () => {
  if (tour.index === tour.steps.length - 1) endTour();
  else showTourStep(tour.index + 1, 1);
});
$('#tour-prev').addEventListener('click', () => showTourStep(tour.index - 1, -1));
$('#tour-skip').addEventListener('click', endTour);
tourEl.addEventListener('click', (e) => { if (!tourCard.contains(e.target)) endTour(); });
window.addEventListener('resize', positionTour);
window.addEventListener('scroll', positionTour, { passive: true });

document.addEventListener('keydown', (e) => {
  if (!tour) return;
  if (e.key === 'Escape') { e.preventDefault(); endTour(); return; }
  if (e.key === 'Tab') { // focus piégé dans la carte
    const items = [...tourCard.querySelectorAll('button:not([disabled]):not(.hidden)')];
    if (!items.length) return;
    const first = items[0];
    const lastItem = items[items.length - 1];
    if (!tourCard.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastItem.focus(); }
    else if (!e.shiftKey && document.activeElement === lastItem) { e.preventDefault(); first.focus(); }
  }
});

$('#changelog-list').addEventListener('click', (e) => {
  const id = e.target.dataset.replay;
  if (id) startTour(id, { force: true });
});

// Connexion / déconnexion
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const err = $('#login-error');
  err.classList.add('hidden');
  try {
    saveSession(await authRequest('password', { email: f.email.value.trim(), password: f.password.value }));
    f.password.value = '';
    await start();
  } catch (ex) {
    err.textContent = ex instanceof TypeError ? 'Erreur réseau, réessaie.' : ex.message;
    err.classList.remove('hidden');
  }
});

$('#logout').addEventListener('click', async () => {
  await saveNote(); // en cas d'échec, le brouillon local est renvoyé à la prochaine connexion
  setNotesOpen(false);
  notes = [];
  noteDirty = false;
  noteWeek = weekKey(new Date());
  notesText.value = '';
  noteStatus('');
  claudeRefs = null;
  try { localStorage.removeItem(CLAUDE_REFS_KEY); } catch { /* stockage indisponible */ }
  saveSession(null);
  tasks = [];
  history = [];
  projects = [];
  clients = [];
  clientsList.query = ''; clientsList.filter = null; clientsList.sort = 'nom'; $('#clients-search').value = '';
  links = [];
  comments = [];
  weeks = [];
  projectTypes = [];
  labels = [];
  recurrences = [];
  openComments.clear();
  openWeeks.clear();
  todoDrafts.clear();
  setAuthed(false);
});

// ---------- Init ----------
async function start() {
  setAuthed(true);
  setPlanningMode(planningMode);
  render();
  await run(async () => {
    [clients, projects, tasks, history, links, comments, weeks, projectTypes, labels, recurrences] = await Promise.all([
      db.listClients(), db.listProjects(), db.list(), db.listHistory(), db.listLinks(), db.listComments(), db.listWeeks(),
      db.listTypes(), db.listLabels(), db.listRecurrences(),
    ]);
    render();
  });
  // Groupes chargés à part (Lot 40) : sans leur table (SQL pas encore exécuté), le planning fonctionne sans eux.
  try {
    taskGroups = await db.listTaskGroups();
    render();
  } catch (ex) {
    console.error(ex);
  }
  // Bloc-notes chargé à part : sans sa table (SQL du Lot 25 pas encore exécuté), le reste de l'application fonctionne.
  try {
    notes = await db.listNotes();
    renderNotes();
    restoreDraft();
  } catch (ex) {
    console.error(ex);
    renderNotes();
    noteStatus(noteError(ex), true);
  }
  if (GOOGLE_CLIENT_ID) loadGis().catch(() => { /* réessayé au clic sur « Google Agenda » */ });
  setTimeout(() => startTour('onboarding-v1'), 400); // une seule fois (état mémorisé)
}

loadSession();
route();
if (session) start();
else setAuthed(false);
