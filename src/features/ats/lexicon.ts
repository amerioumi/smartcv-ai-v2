/* Savoir-faire, logiciels et acronymes reconnus dans une annonce, de métiers variés. Les entrées sont
   séparées par « | », les écritures équivalentes d'une même notion par « = » (« CRM » vaut « gestion de
   la relation client »). Ce lexique ne sert qu'à comparer : rien n'est jamais ajouté à un CV. */
const METIERS = `gestion de projet=conduite de projet=pilotage de projet|management d'équipe=encadrement d'équipe=management=encadrement|conduite du changement|gestion des risques|gestion de la relation client=crm=customer relationship management|relation client|service client|service après-vente=sav|vente|négociation commerciale=négociation|prospection|développement commercial=business development|b2b|b2c|appels d'offres=appel d'offres|fidélisation|merchandising|caisse|accueil|secrétariat|saisie|gestion administrative
marketing digital=webmarketing|référencement naturel=seo|référencement payant=sea|réseaux sociaux=community management|communication|rédaction web|rédaction|e-commerce=commerce électronique|emailing=e-mailing|content marketing=marketing de contenu|inbound marketing|stratégie de marque=branding|événementiel
comptabilité générale|comptabilité analytique|comptabilité=accounting|contrôle de gestion|analyse financière|gestion de la paie=paie=payroll|déclarations de tva=déclaration de tva=tva|clôture mensuelle=clôtures mensuelles|clôture annuelle|rapprochement bancaire=rapprochements bancaires|fiscalité|consolidation|trésorerie|audit interne|audit|facturation|recouvrement|ifrs|budget|reporting|indicateurs de performance=kpi|recrutement|formation professionnelle|gestion des talents|droit du travail|droit social|sirh
chaîne logistique=supply chain|logistique|approvisionnement|gestion des stocks|gestion d'entrepôt=wms|achats|relation fournisseurs|contrôle qualité|assurance qualité|qualité|iso 9001|iso 14001|qhse=hse|sécurité au travail|hygiène|haccp|maintenance préventive|maintenance|gmao|production|amélioration continue=lean management=lean=kaizen|six sigma|développement durable=rse
soins|cuisine|service en salle|btp|électricité|habilitation électrique|plomberie|soudure|permis b=permis de conduire|caces|lecture de plans|automates programmables=automate programmable`;

const NUMERIQUE = `méthodes agiles=méthode agile=agile|scrum|kanban|intégration continue=ci/cd=déploiement continu|devops|tests unitaires|tests automatisés=automatisation des tests|architecture logicielle|microservices|api rest=rest api|graphql|sécurité informatique=cybersécurité|réseaux informatiques=réseaux|administration système=administration systèmes|support utilisateur=helpdesk|analyse de données=data analysis|visualisation de données=data visualisation|bases de données=base de données|apprentissage automatique=machine learning|intelligence artificielle|cloud computing|virtualisation|statistiques
python|java|javascript|typescript|golang|rust|ruby on rails=ruby|scala|kotlin|swift|objective-c|php|c#|c++|.net=dotnet=asp.net|react native|react=react.js=reactjs|angular|vue.js=vuejs|next.js=nextjs|node.js=nodejs|express.js|django|flask|fastapi|spring boot|hibernate|symfony|laravel|flutter|html|css|sass|tailwind css=tailwind|bootstrap|jquery|webpack
sql|pl/sql|nosql|postgresql=postgres|mysql|mariadb|oracle|sql server|mongodb|redis|elasticsearch|snowflake|bigquery|databricks|apache spark|hadoop|kafka|airflow|dbt|git|github|gitlab|docker|kubernetes|terraform|ansible|jenkins|amazon web services=aws|microsoft azure=azure|google cloud=gcp|linux|windows server|active directory|vmware|cisco|sap s/4hana=s/4hana|sap`;

const LOGICIELS = `microsoft excel=excel|vba|macros|tableaux croisés dynamiques|microsoft word=word|powerpoint|outlook|microsoft office=pack office=suite office|microsoft 365=office 365|google workspace=g suite|microsoft teams|slack|sharepoint
power bi|tableau software|qlik|looker|google analytics|google ads|meta ads=facebook ads|google tag manager|matomo|semrush|mailchimp|hubspot|salesforce|pipedrive|zoho|zendesk|dynamics 365|navision=business central|odoo|sage|cegid|pennylane|quickbooks|silae|adp|workday
jira|confluence|trello|asana|monday.com|notion|miro|ms project=microsoft project|figma|sketch|adobe xd|invision|framer|webflow|wordpress|shopify|prestashop|magento|canva|photoshop|illustrator|indesign|after effects|premiere pro|lightroom|adobe creative suite=suite adobe|blender|cinema 4d
autocad|solidworks|catia|creo|inventor|revit|archicad|sketchup|bim|matlab|spss|sas|labview|tia portal|solidedge`;

const CONCEPTION = `design system|prototypage|recherche utilisateur=user research|tests utilisateurs=user testing|accessibilité=rgaa|ux design=expérience utilisateur|ui design=design d'interface|design thinking|wireframes=wireframing|responsive design`;

const LANGUES = `anglais=english|espagnol|allemand|italien|portugais|arabe|chinois=mandarin|japonais|néerlandais`;

const SAVOIR_ETRE = `autonomie|rigueur|travail en équipe=esprit d'équipe|sens de l'organisation=organisation|adaptabilité|leadership|force de proposition|gestion des priorités`;

export const LEXICON: string[][] = [METIERS, NUMERIQUE, LOGICIELS, CONCEPTION, LANGUES, SAVOIR_ETRE].join('\n').split(/[|\n]/).filter(Boolean).map((entry) => entry.split('='));

/* Noms qui sont aussi des mots courants : ils ne comptent dans une annonce que s'ils sont écrits avec une
   majuscule (« des notions d'anglais » n'est pas le logiciel Notion). */
export const PROPER_ONLY = new Set(['notion', 'word', 'sketch', 'sage', 'oracle', 'inventor', 'swift', 'rust', 'scala', 'flask', 'spark', 'slack', 'miro', 'looker', 'canva', 'framer', 'blender', 'creo', 'sas', 'adp', 'zoho', 'asana', 'express.js', 'react', 'angular', 'ruby on rails']);
