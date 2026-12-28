# Traitement des eaux usées par station mécanisée (OW-1) - Qualification obligatoire du Québec

**Projet privé en révision.** Exercices originaux en français pour les parcours du certificat OW-1 comportant un examen. Préparation indépendante, sans affiliation au Ministère. Ne remplace ni la formation prescrite ni la vérification du dossier.

La mention de validation dans le manifeste concerne la structure des données. Les réponses, les scénarios, les références et la couverture pédagogique demeurent à valider par une personne qualifiée. Aucun numéro de question n'est réservé. La banque est absente des registres de vente, de qualification et de diffusion.

## Parcours et examen

La voie du [diplôme reconnu](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-eaux-usees-station-mecanisee) demande une inscription et une analyse du dossier. Vérifiez le parcours avant de choisir un examen blanc. L'Accès et le rehaussement sont distincts. Consultez le [guide d'orientation](../ORIENTATION-OW.md) pour les trois catégories de qualification.
La fiche ministérielle du parcours décrit un examen à choix multiple de trois heures, avec un seuil de 60 %. La préparation est en français. Les deux fiches mentionnent la possibilité de demander un examen en anglais dans les cas prévus par la Charte de la langue française. Confirmer les conditions applicables au dossier auprès du Ministère.

| Parcours | Fourchette publiée | Pratique proposée | Minimum en pratique |
|---|---:|---:|---:|
| [Accès](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-eaux-usees-station-mecanisee/ow-1-acces) | 45 à 50 | 50 | 30 |
| [Rehaussement](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-eaux-usees-station-mecanisee-rehaussement) | 30 à 40 | 35 | 21 |

| Compétence | Part indicative | Accès | Rehaussement |
|---|---:|---:|---:|
| Suivi et entretien du réseau d'égout | 23 % | 12 | 8 |
| Mesure du débit | 20 % | 10 | 7 |
| Échantillonnage des eaux brutes et suivi du traitement | 57 % | 28 | 20 |

Le volet de mesure couvre les canaux jaugeurs, les déversoirs, les conduites sous pression et la vérification des instruments. Dans le volet échantillonnage et traitement, les exercices d'eau brute portent sur la représentativité, les variations de charge et les contrôles de qualité. Le suivi de l'effluent fait partie du suivi du traitement. Les fiches du Ministère ne donnent pas de sous-quotas pour ces thèmes.

Les longueurs choisies, les quatre choix par question et la notation de toutes les réponses sont des conventions de pratique Échelon. Les quotas suivent les plus forts restes, avec priorité au premier domaine en cas d’égalité. Le nombre exact, le nombre de choix et le traitement de questions expérimentales ne sont pas garantis. La banque permet d’approfondir chaque sujet. Sa composition n’est pas le barème d’un examen.

## Étude et vérification

Lire les fiches dans [overviews.json](overviews.json), puis utiliser les explications de [REVIEW.md](REVIEW.md) pour discuter des erreurs. Les profils locaux dans [practice-profiles.json](practice-profiles.json) ne modifient aucune session. Les hypothèses de calcul sont propres aux exercices et ne définissent pas de consignes d’exploitation. Se référer aux procédures du site pour toute intervention.

### 1. Réseau et arrivée à la station mécanisée

Reconstituez ce que le réseau peut livrer, ce que la station peut recevoir et la façon dont les écarts se manifestent en période de pointe ou de panne.

Distinguez une pointe brève au démarrage d'un poste et une surcharge maintenue pendant plusieurs jours.

### 2. Collecte et prétraitement

Suivez l'eau depuis les branchements jusqu'aux grilles et au dessableur. Le moment d'une variation aide à localiser son origine.

Ramenez les durées à l'unité du débit avant de faire un bilan.

### 3. Pompage et hydraulique

Reliez le niveau du puits, les pertes de charge et la capacité réelle des pompes pour comprendre un cycle de relèvement.

Distinguez le débit net de vidange du débit refoulé.

### 4. Désinfection des effluents

Distinguez ce que mesure un appareil, ce que reçoit l'eau et ce que confirme le suivi microbiologique.

Une intensité locale ne donne pas à elle seule la dose reçue sur tous les trajets.

### 5. Instrumentation et suivi des procédés

Suivez le trajet du signal, de la sonde à la commande de l'équipement, puis vérifiez que l'action attendue s'est produite.

Une erreur constante évoque un biais de zéro. Une erreur proportionnelle évoque un problème de gain.

### 6. Débitmétrie en station mécanisée

Une hauteur mesurée en canal et une vitesse mesurée en conduite pleine peuvent toutes deux servir à calculer un débit. Avant de lire la valeur, repérez la géométrie et le régime d'écoulement.

Repérez si l'erreur annoncée est un pourcentage de la lecture ou de la pleine échelle.

### 7. Caractérisation de l'affluent en station mécanisée

Une station retire une grande partie des matières en suspension au primaire, mais la charge carbonée reste élevée. Pour comprendre cet écart, suivez les différentes fractions de la pollution de l'entrée jusqu'au traitement biologique.

Vérifiez si les données concernent l'eau brute, l'entrée du primaire ou l'eau clarifiée.

### 8. Traitement biologique en station mécanisée

Suivez séparément le trajet de l'eau et celui des solides dans une filière mécanisée. Ce raisonnement permet de lire les bilans et de distinguer une conversion biologique d'un retrait réel.

Incluez les pertes à l'effluent dans le bilan des solides. Ne comptez pas le retour interne comme une purge.

### 9. Clarification et gestion des boues

Dans un décanteur, l'eau clarifiée quitte le bassin par les déversoirs. Les matières déposées sont soutirées au fond et les flottants sont recueillis en surface.

Pour calculer la charge par mètre de déversoir, additionnez les longueurs réellement en service.

### 10. Échantillonnage de l'affluent et de l'effluent

À l'entrée, le débit et les matières en suspension changent au fil de la journée. À la sortie, le suivi porte sur l'eau traitée. Pour interpréter un résultat, identifiez le point de prélèvement, le paramètre et la période représentée.

Distinguez une mesure ponctuelle d'une moyenne sur une période.

### 11. Entretien, registres et sécurité

Une intervention commence par l'identification de l'équipement et des risques. Elle se termine par la consignation de ce qui a été observé et réalisé.

Distinguez une consigne de commande de l'état réel de la machine.

## Sources techniques

Les références étayent les sujets des exercices originaux. Les chapitres préliminaires du guide technique décrivent des procédés. Les principes de pompage tirés du guide ontarien servent aux bilans et à la compréhension des équipements. Pour les exigences québécoises, vérifier la version applicable du Règlement sur les ouvrages municipaux d'assainissement des eaux usées (ROMAEU), du Règlement sur la santé et la sécurité du travail (RSST) et les consignes propres à l'installation. Les modalités d'examen proviennent des deux fiches ministérielles ci-dessus.

- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 4, Hydraulique, 2026](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/4-hydraulique.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 3, Débits et charges, 2026](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/3-debits-charges.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 18, Autres éléments d'une station d'épuration (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/18-autres-elements-station-epuration.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 5, Prétraitement (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/5-pretraitement.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 15, Désinfection (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/15-desinfection.pdf)
- [Ontario, Design Guidelines for Sewage Works, Sewage Pumping Stations (principes techniques généraux)](https://www.ontario.ca/document/design-guidelines-sewage-works/sewage-pumping-stations)
- [CEAEQ, Cahier 7, Méthodes de mesure du débit, 3e édition, 2019, chapitres 3, 4 et 6 et annexe 1](https://www.ceaeq.gouv.qc.ca/documents/publications/echantillonnage/debit_conduit_ouvC7.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 3, Débits et charges, section 3.3, 2026](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/3-debits-charges.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 13, Séparation solide-liquide, section 13.1 (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/13-separation-solide-liquide.pdf)
- [MELCCFP, Guide technique, chapitre 10, Procédés biologiques mécanisés à cultures en suspension (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/10-procedes-bio-mecanises-cultures-suspension.pdf)
- [MELCCFP, Guide technique, chapitre 11, Procédés biologiques mécanisés à cultures fixées et procédés hybrides (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/11-procedes-bio-mecanises-cultures-fixes.pdf)
- [MELCCFP, Guide technique, chapitre 12, Système d'aération (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/12-systeme-aeration.pdf)
- [MELCCFP, Guide technique, chapitre 14, Nutriments (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/14-nutriments.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 13, Séparation solide-liquide (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/13-separation-solide-liquide.pdf)
- [CEAEQ, Guide d'échantillonnage à des fins d'analyses environnementales, cahier 2, Échantillonnage des rejets liquides, révision du 21 juillet 2009](https://www.ceaeq.gouv.qc.ca/documents/publications/echantillonnage/rejets_liquidesC2.pdf)
- [LégisQuébec, Règlement sur la santé et la sécurité du travail, S-2.1, r. 13, articles 195 à 202 et 308 à 308.2](https://www.legisquebec.gouv.qc.ca/fr/document/rc/S-2.1,%20r.%2013)
- [LégisQuébec, Règlement sur les ouvrages municipaux d'assainissement des eaux usées, Q-2, r. 34.1, article 14, registre](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2034.1)
- [CEAEQ, Cahier 7, Méthodes de mesure du débit, 3e édition, 2019, chapitres 9 et 10, bilan de pompage](https://www.ceaeq.gouv.qc.ca/documents/publications/echantillonnage/debit_conduit_ouvC7.pdf)
- [LégisQuébec, Règlement sur les ouvrages municipaux d'assainissement des eaux usées, Q-2, r. 34.1, article 9, suivi des débordements](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2034.1)
- [LégisQuébec, Règlement sur les ouvrages municipaux d'assainissement des eaux usées, Q-2, r. 34.1, article 4, mesure du débit journalier](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2034.1)

## Reproduction locale

À la racine du dépôt, exécuter `node --require ./scripts/test-safety.cjs scripts/qc-bank.mjs check ow1`, puis `node --require ./scripts/test-safety.cjs --test content/qc-banks/ow-profiles.test.mjs`. Aucun accès à une base de données n’est requis.
