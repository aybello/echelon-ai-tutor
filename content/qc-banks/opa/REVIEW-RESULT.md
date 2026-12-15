# OPA : dossier de révision de publication

## Portée

Le propriétaire a autorisé l'activation le 15 décembre 2026. Manus AI a réalisé les corrections et les contrôles déterministes. Les appels de révision séparés utilisent le même modèle et des contextes neufs. Aucune vérification entre modèles différents, révision par un opérateur titulaire du certificat ou approbation gouvernementale n'est revendiquée.

La banque contient 250 questions, dont 75 calculs. Les examens blancs Echelon ne sont pas les examens officiels et ne remplacent pas la formation obligatoire.

## Historique exact de révision

La révision complète a couvert 175 questions conceptuelles et 75 calculs. Réponse : `resp_068775274e0e8e5a006b20ffe5703087d2a735b8dbbee421f0`. Son verdict était `request_changes`, pas une approbation. Les corrections signalées ont été appliquées aux sources. Les réponses numériques et expressions ont été confirmées lors de cette révision.

La révision ciblée des corrections, réponse `resp_00a72c947581ac31006b2103f6f15487d2a5ce2fab1797088b`, a confirmé la résolution des constats précédents, tout en demandant une dernière clarification de l'explication OPA à la ligne 73. Elle n'a pas révisé de nouveau les 500 questions. Cette clarification et le raccourcissement de la réponse ORD à la ligne 94 ont ensuite été vérifiés dans un nouvel appel ciblé, réponse `resp_05498a0608809afc006b2105f33f1887d2bb50f8b69483f37d`, verdict `approve` sans problème signalé.

Pour ces trois appels, modèle retourné : `gpt-6.2-astra`, effort retourné : `max`, statut : `completed`. Les verdicts originaux et les reçus complets restent conservés dans le dossier de publication privé, sans être remplacés par de fausses approbations.

Les contrôles locaux stricts lint, build et check passent. Les 75 expressions numériques sont recalculées par le constructeur. Empreinte SHA-256 du JSON : `9cd5ed69365162e8e96c50144904a2da7207a255a9384cdda4ea632cc952579d`.

## Empreintes finales

- `config.json` : `e39c5ceb73dda9ae6d63246cdd5e5401b020527e427de4f41cd2431792a7ccf8`
- `source/conceptual.txt` : `a43b7cf4c3eb868cd25a8c5042c1af0c97e89fcc714f5015df981e7c5dd2eecf`
- `source/calculations.txt` : `f2060ab7cf49450496f864d497c7b58b326f78ef70182149b36beead19a3d415`
- `questions/bank-250.json` : `9cd5ed69365162e8e96c50144904a2da7207a255a9384cdda4ea632cc952579d`

## Limites

[
  "All 75 expressions were recalculated manually. At the specified precision, no computed answer coincides with a supplied numeric distractor; no numeric expression needs replacement.",
  "Actual source filenames were not supplied, so file values identify the two numbered source blocks. Regulatory checks used the supplied source-verification facts; the linked law, guides, local extracts, build and rendered bank were not independently accessed."
]

Les sources officielles ont été vérifiées séparément par Manus AI. Les appels de révision ont utilisé les extraits et notes fournis, sans récupérer eux-mêmes les liens. La revue est assistée par IA. La génération locale et ce dossier ne prouvent pas une importation. Seuls les reçus privés et la lecture de contrôle établissent la publication des données.
