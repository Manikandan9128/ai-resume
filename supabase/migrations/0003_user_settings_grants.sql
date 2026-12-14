-- Fix "permission denied for table user_settings": grant table privileges (RLS still limits rows).
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.user_settings to authenticated, service_role;
