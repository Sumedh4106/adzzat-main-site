import { useState, useRef, useCallback, useEffect } from "react";
import { uploadResume, getResumeParsed } from "../api/adzzat";
import { track } from "../lib/analytics";
import { EVENTS } from "../lib/analytics-events";

const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 15; // 30s max polling

/**
 * Hook that manages resume upload + parsed data retrieval lifecycle.
 *
 * Flow:
 * 1. User selects a file → call uploadAndParse(file)
 * 2. File is uploaded immediately via uploadResume()
 * 3. We poll getResumeParsed() until extraction data appears (async backend processing)
 * 4. Returns { parsedData, isParsing, parseError, hasUploaded }
 */
export default function useResumeParse(getToken) {
  const [parsedData, setParsedData] = useState(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [hasUploaded, setHasUploaded] = useState(false);
  const pollRef = useRef(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const pollStartRef = useRef(0);
  const pollForParsed = useCallback(
    async (token, attempt = 0) => {
      if (attempt === 0) pollStartRef.current = Date.now();
      if (attempt >= MAX_POLL_ATTEMPTS) {
        setIsParsing(false);
        return; // silent failure — auto-fill is best-effort
      }

      try {
        const result = await getResumeParsed(token);
        if (result?.parsed) {
          setParsedData(result.parsed);
          setIsParsing(false);
          // Fire the parse-complete event with rough signal counts —
          // useful for debugging when "the parse worked but autofill
          // didn't populate" reports come in.
          const parsed = result.parsed || {};
          track(EVENTS.RESUME_PARSE_COMPLETED, {
            ms_to_parse: Date.now() - pollStartRef.current,
            skills_count: Array.isArray(parsed.skills) ? parsed.skills.length : 0,
            education_count: Array.isArray(parsed.education) ? parsed.education.length : 0,
            experience_count: Array.isArray(parsed.experience) ? parsed.experience.length : 0,
            has_phone: !!parsed.phone,
            has_linkedin: !!parsed.linkedin || !!parsed.linkedinUrl,
          });
          return;
        }
      } catch {
        // ignore poll errors — keep trying
      }

      pollRef.current = setTimeout(
        () => pollForParsed(token, attempt + 1),
        POLL_INTERVAL_MS
      );
    },
    []
  );

  const uploadAndParse = useCallback(
    async (file) => {
      setIsParsing(true);
      setParseError(null);
      setParsedData(null);
      stopPolling();

      const startedAt = Date.now();
      track(EVENTS.RESUME_UPLOAD_STARTED, {
        file_size_bytes: file?.size ?? 0,
        // Method is informational — drag-drop vs file picker isn't
        // currently distinguishable from this hook, so leave it null
        // and let the call site override if it knows.
      });

      try {
        const token = await getToken();
        await uploadResume(token, file);
        setHasUploaded(true);
        track(EVENTS.RESUME_UPLOADED, {
          file_size_bytes: file?.size ?? 0,
          ms_to_upload: Date.now() - startedAt,
        });

        // Start polling for parsed data
        pollForParsed(token, 0);
      } catch (err) {
        // Capture the upload-failed signal too — every funnel needs a
        // denominator. We cap the error text length at the wrapper.
        track(EVENTS.RESUME_UPLOADED, {
          file_size_bytes: file?.size ?? 0,
          ms_to_upload: Date.now() - startedAt,
          success: false,
          error_code: err?.response?.status || 0,
        });
        setParseError(err?.message || "Upload failed");
        setIsParsing(false);
        setHasUploaded(false);
      }
    },
    [getToken, stopPolling, pollForParsed]
  );

  const reset = useCallback(() => {
    stopPolling();
    setParsedData(null);
    setIsParsing(false);
    setParseError(null);
    setHasUploaded(false);
  }, [stopPolling]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => { stopPolling(); };
  }, [stopPolling]);

  return {
    parsedData,
    isParsing,
    parseError,
    hasUploaded,
    uploadAndParse,
    reset,
  };
}
