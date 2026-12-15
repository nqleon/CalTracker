# Réseau social (facultatif)

Amis par @pseudo + photos de repas, via Supabase (gratuit). Désactivé tant que `social-config.js` est vide : l'application reste 100 % hors ligne.

1. Créer un projet sur supabase.com (région Europe).
2. SQL Editor → New query → coller `supabase-setup.sql` → Run.
3. Authentication → Providers → Email : désactiver « Confirm email » (inscription immédiate).
4. Project Settings → API : copier **Project URL** et la clé **anon public** dans `social-config.js`.

La clé anon est publique par conception : la sécurité repose sur les règles SQL (RLS) du fichier `supabase-setup.sql`.
Photos : JPEG ≤ 1 Mo, privées (visibles par les amis uniquement), supprimées de l'affichage après 30 jours puis effacées par leur auteur à sa prochaine connexion.
