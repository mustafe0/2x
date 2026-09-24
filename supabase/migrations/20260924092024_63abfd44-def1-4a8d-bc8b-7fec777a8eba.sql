CREATE OR REPLACE FUNCTION public.start_conversation(_other uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); cid uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF me = _other THEN RAISE EXCEPTION 'self'; END IF;
  IF NOT public.is_active_account(me) OR NOT public.is_active_account(_other) THEN RAISE EXCEPTION 'account unavailable'; END IF;
  IF public.is_blocked_pair(me, _other) THEN RAISE EXCEPTION 'blocked'; END IF;
  SELECT a.conversation_id INTO cid FROM public.conversation_members a
    JOIN public.conversation_members b ON b.conversation_id = a.conversation_id AND b.user_id = _other
    JOIN public.conversations c ON c.id = a.conversation_id AND c.is_support = false
    WHERE a.user_id = me LIMIT 1;
  IF cid IS NOT NULL THEN RETURN cid; END IF;
  INSERT INTO public.conversations (is_support) VALUES (false) RETURNING id INTO cid;
  INSERT INTO public.conversation_members (conversation_id, user_id) VALUES (cid, me), (cid, _other);
  RETURN cid;
END; $$;
REVOKE ALL ON FUNCTION public.start_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_conversation(uuid) TO authenticated;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE lower(email) = 'vipqoslaye@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

UPDATE public.profiles p SET city = r.city, region = r.region, country = r.country
FROM (SELECT DISTINCT ON (user_id) user_id, city, region, country FROM public.ip_location_records
      WHERE city IS NOT NULL ORDER BY user_id, detected_at DESC) r
WHERE p.id = r.user_id AND p.city IS NULL;