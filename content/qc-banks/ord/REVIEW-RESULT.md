# ORD : dossier de révision de publication

## Portée

Le propriétaire a autorisé l'activation le 15 décembre 2026. Manus AI a réalisé les corrections et les contrôles déterministes. Les appels de révision séparés utilisent le même modèle et des contextes neufs. Aucune vérification entre modèles différents, révision par un opérateur titulaire du certificat ou approbation gouvernementale n'est revendiquée.

La banque contient 250 questions, dont 75 calculs. Les examens blancs Echelon ne sont pas les examens officiels et ne remplacent pas la formation obligatoire.

## Historique exact de révision

La révision complète a couvert 175 questions conceptuelles et 75 calculs. Réponse : `resp_0431f4033fd27ad4006b20ffe56c1c87d286f0d8557b997502`. Son verdict était `request_changes`, pas une approbation. Les corrections signalées ont été appliquées aux sources. Les réponses numériques et expressions ont été confirmées lors de cette révision.

La révision ciblée des corrections, réponse `resp_00a72c947581ac31006b2103f6f15487d2a5ce2fab1797088b`, a confirmé la résolution des constats précédents, tout en demandant une dernière clarification de l'explication OPA à la ligne 73. Elle n'a pas révisé de nouveau les 500 questions. Cette clarification et le raccourcissement de la réponse ORD à la ligne 94 ont ensuite été vérifiés dans un nouvel appel ciblé, réponse `resp_05498a0608809afc006b2105f33f1887d2bb50f8b69483f37d`, verdict `approve` sans problème signalé.

Pour ces trois appels, modèle retourné : `gpt-6.2-astra`, effort retourné : `max`, statut : `completed`. Les verdicts originaux et les reçus complets restent conservés dans le dossier de publication privé, sans être remplacés par de fausses approbations.

Les contrôles locaux stricts lint, build et check passent. Les 75 expressions numériques sont recalculées par le constructeur. Empreinte SHA-256 du JSON : `63d6dfefb13231e5e826d59dc0499682b2e6b67e4edd338b170c1e8c155503d7`.

## Empreintes finales

- `config.json` : `23b20e430bcfcca11b8ba4201fe2b938a13933fa4e043e78e81e07627a4f3db2`
- `source/conceptual.txt` : `7d2c68352eefcd0e3857bd35fda3e027a6eeae5c83d59f7da57f0ecf72ace985`
- `source/calculations.txt` : `6eacaeb091611c939b127928432dfdec88d9a888c9ac18147257ba58e4bff707`
- `questions/bank-250.json` : `63d6dfefb13231e5e826d59dc0499682b2e6b67e4edd338b170c1e8c155503d7`

## Limites

"All 75 expressions give the intended result at the stated precision, with no numeric distractor matching that result. Review was limited to the pasted bank and supplied source-verification notes. Actual filenames were not provided, so the source labels and line numbers identify the edits. I did not independently retrieve the linked legal texts or guides, inspect rendered items, or rerun the build."

Les sources officielles ont été vérifiées séparément par Manus AI. Les appels de révision ont utilisé les extraits et notes fournis, sans récupérer eux-mêmes les liens. La revue est assistée par IA. La génération locale et ce dossier ne prouvent pas une importation. Seuls les reçus privés et la lecture de contrôle établissent la publication des données.
