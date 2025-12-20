-- Allow anyone to verify codes (needed for code validation)
CREATE POLICY "Anyone can verify access codes"
ON public.credential_access_codes FOR SELECT
USING (true);

-- Drop the admin-only select policy
DROP POLICY IF EXISTS "Admins can view access codes" ON public.credential_access_codes;

-- Allow authenticated users to update codes (for marking as used)
CREATE POLICY "Users can mark codes as used"
ON public.credential_access_codes FOR UPDATE
USING (used_by IS NULL)
WITH CHECK (true);