# Traitement des eaux usées par étang aéré (OW-2) - Qualification obligatoire du Québec

**Projet privé en révision.** Exercices originaux en français pour les parcours du certificat OW-2 comportant un examen. Préparation indépendante, sans affiliation au Ministère. Ne remplace ni la formation prescrite ni la vérification du dossier.

La mention de validation dans le manifeste concerne la structure des données. Les réponses, les scénarios, les références et la couverture pédagogique demeurent à valider par une personne qualifiée. Aucun numéro de question n'est réservé. La banque est absente des registres de vente, de qualification et de diffusion.

## Parcours et examen

Le parcours initial et le rehaussement depuis OW-3 diffèrent. La formation sur les étangs reste propre à cette qualification.
Les deux fiches ministérielles décrivent un examen à choix multiple de trois heures, avec un seuil de 60 %. La préparation est en français. Confirmer les conditions applicables au dossier auprès du Ministère.

| Parcours | Fourchette publiée | Pratique proposée | Minimum en pratique |
|---|---:|---:|---:|
| [Qualification](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-eaux-usees-etang-aere) | 35 à 45 | 40 | 24 |
| [Rehaussement](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-eaux-usees-station-etang-aere-rehaussement) | 30 à 40 | 32 | 20 |

| Compétence | Part indicative | Qualification | Rehaussement |
|---|---:|---:|---:|
| Réseau | 12,5 % | 5 | 4 |
| Mesure du débit | 12,5 % | 5 | 4 |
| Échantillonnage des eaux brutes | 40 % | 16 | 13 |
| Exploitation des étangs | 35 % | 14 | 11 |

La longueur de chaque simulation, les quatre choix par question et la notation de toutes les réponses sont des conventions de pratique d'Echelon. Les quotas suivent les plus forts restes, avec priorité au premier domaine en cas d’égalité. Le nombre exact, le nombre de choix et le traitement de questions expérimentales ne sont pas garantis. La banque permet d’approfondir chaque sujet. Sa composition n’est pas le barème d’un examen.

## Étude et vérification

Lire les fiches dans [overviews.json](overviews.json), puis utiliser les explications de [REVIEW.md](REVIEW.md) pour discuter des erreurs. Les profils locaux dans [practice-profiles.json](practice-profiles.json) ne modifient aucune session. Les hypothèses de calcul sont propres aux exercices et ne définissent pas de consignes d’exploitation. Se référer aux procédures du site pour toute intervention.

### 1. Exploitation des réseaux d'égout

Reliez le comportement du réseau par temps sec, en période de pluie et à la fonte des neiges aux observations faites à la station.

Un curage peut dégager une conduite sans réparer une fissure.

### 2. Mesure du débit

Du canal au rapport journalier, reliez la grandeur observée au volume qui traverse le point de mesure. Un débit plausible au pupitre peut cacher une erreur de zéro, une mauvaise unité ou une perte de communication.

Distinguez une variation de niveau d'une variation de débit. La relation dépend de l'ouvrage.

### 3. Caractérisation de l'eau brute

Pour comprendre ce qui arrive aux étangs, commencez par délimiter les flux. Une concentration décrit une teneur. La charge indique la masse qui entre pendant une période donnée.

Tracez la frontière du bilan et repérez les dérivations et les retours.

### 4. Logistique des prélèvements à l'affluent

À l'arrivée des eaux brutes, la préparation des flacons et la traçabilité du lot conditionnent l'utilité des résultats reçus du laboratoire.

Si la collecte se poursuit après minuit, notez les dates et heures de début et de fin.

### 5. Asservissement de l'échantillonneur au débit

Vérifiez comment le volume d'eau brute mesuré déclenche les prises qui forment l'échantillon composé.

Distinguez les mètres cubes d'affluent des millilitres recueillis.

### 6. Interprétation des résultats à l'affluent

Une valeur inhabituelle à l'entrée des étangs peut traduire un événement réel ou une différence de mesure. Vérifiez le contexte avant de conclure.

Placez le résultat à la date du prélèvement sur le graphique.

### 7. Hydraulique des étangs

Deux étangs de même volume peuvent traiter l'eau très différemment. Suivez son trajet et vérifiez quelle part du volume reste disponible.

Repérez le débit qui traverse réellement la cellule étudiée.

### 8. Aération et transfert d'oxygène

Un débit d'air normal au collecteur peut cacher un manque d'oxygène dans une cellule. Comparez la distribution de l'air, le transfert à l'eau et la demande biologique.

Distinguez les m³ d'air par heure des kg d'oxygène transférés par heure.

### 9. Rendement et suivi des étangs

Un bon enlèvement de la matière carbonée peut coïncider avec une hausse de l'azote ammoniacal. Interprétez chaque indicateur selon le phénomène qu'il mesure.

Comparez des périodes représentatives du passage de l'eau.

### 10. Exploitation saisonnière et boues

Au dégel, l'activité biologique peut reprendre alors que des dépôts hivernaux se remettent en suspension. Reliez les variations de l'oxygène et des solides à la saison et au mode d'exploitation.

Distinguez la vidange du surnageant de l'extraction des boues.

## Sources techniques

Références d’appui par sujet, consultées pour préparer des exercices originaux. Aucune question d’un examen officiel n’a été reprise. Les fiches du Ministère ci-dessus priment pour les modalités d’examen.

- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 3, Débits et charges](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/3-debits-charges.pdf)
- [U.S. EPA, Collection and Lift Station Maintenance (principes techniques généraux de suivi et d'inspection)](https://www.epa.gov/compliance/collection-and-lift-station-maintenance-reducing-risk-sanitary-sewer-overflows)
- [CEAEQ, Cahier 7, Méthodes de mesure du débit, 3e édition](https://www.ceaeq.gouv.qc.ca/documents/publications/echantillonnage/debit_conduit_ouvC7.pdf)
- [CEAEQ, Cahier 2, Échantillonnage des rejets liquides](https://www.ceaeq.gouv.qc.ca/documents/publications/echantillonnage/rejets_liquidesC2.pdf)
- [MELCCFP, CEAEQ, Guide d'échantillonnage à des fins d'analyses environnementales, cahier 1, Généralités](https://www.ceaeq.gouv.qc.ca/documents/publications/echantillonnage/generalitesC1.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 9, Lagunage (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/9-lagunage.pdf)
- [MELCCFP, Guide pour l'étude des technologies conventionnelles de traitement des eaux usées d'origine domestique, chapitre 12, Système d'aération (préliminaire, 2023)](https://www.environnement.gouv.qc.ca/eau/eaux-usees/domestique/12-systeme-aeration.pdf)

### Portée des références

- Les chapitres 3 (2026), 9 et 12 (versions préliminaires de 2023) du guide québécois appuient les exercices techniques. Les calculs utilisent les hypothèses de chaque énoncé. Les valeurs des exemples ne constituent ni des normes de rejet ni des consignes de réglage.
- Les cahiers 1 (2023), 2 (2009) et 7 (2019) du guide d'échantillonnage appuient respectivement le suivi des échantillons, les prélèvements et les mesures de débit. Pour les prises asservies au débit, distinguez le principe de la section 4.2 du cahier 2 des valeurs fictives de programmation propres à chaque exercice.
- Pour les exercices 14 à 20 et 204 à 205, les [diapositives techniques de l'EPA](https://www.epa.gov/system/files/documents/2023-07/liftstation-webinar-slides.pdf) illustrent l'inspection, le nettoyage et les registres (pages 10, 13 à 17, 33 et 51). Les exemples de localisation et de calcul sont originaux. Les dispositions réglementaires américaines de cette présentation ne s'appliquent pas à ces exercices québécois.

## Reproduction locale

À la racine du dépôt, exécuter `node --require ./scripts/test-safety.cjs scripts/qc-bank.mjs check ow2`, puis `node --require ./scripts/test-safety.cjs --test content/qc-banks/ow-profiles.test.mjs`. Aucun accès à une base de données n’est requis.
