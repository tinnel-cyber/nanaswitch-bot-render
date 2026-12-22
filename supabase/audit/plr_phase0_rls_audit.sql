-- Audit LECTURE SEULE (aucune modification) à exécuter dans le SQL Editor Supabase de PRODUCTION.
-- Envoyer les 4 résultats pour que l'on décide des corrections RLS à appliquer sur le LMS existant.

-- 1. Types réels des colonnes clés
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('tenants','courses','lessons','enrollments','store_collaborators','tenant_members')
  AND column_name IN ('id','tenant_id','course_id','student_id','user_id','owner_id')
ORDER BY table_name, column_name;

-- 2. RLS activée ou non sur les tables LMS / tenant
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
  AND c.relname IN ('courses','lessons','enrollments','course_content_bank','student_quizzes','tenants','tenant_members','store_collaborators')
ORDER BY 1;

-- 3. Politiques permissives (USING true) sur ces tables
SELECT tablename, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('courses','lessons','enrollments','course_content_bank','student_quizzes')
ORDER BY tablename, policyname;

-- 4. Fonctions attendues par les nouvelles migrations
SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND proname IN ('can_manage_store','nana_rls_is_super_admin','is_super_admin');
