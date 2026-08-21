GRANT SELECT, INSERT, DELETE ON public.admin_allowlist TO authenticated;
GRANT ALL ON public.admin_allowlist TO service_role;

CREATE POLICY admin_allowlist_admin_insert ON public.admin_allowlist
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY admin_allowlist_admin_delete ON public.admin_allowlist
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));