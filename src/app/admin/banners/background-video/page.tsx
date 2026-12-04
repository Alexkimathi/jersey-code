"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/Button";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { getAdminToken } from "@/lib/auth/client";

export default function BackgroundVideoPage() {
  const { adminUser, isLoading } = useAdminAuth();
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    async function load() {
      const token = getAdminToken();
      if (!token) { setError("No admin token found — please log in again."); return; }
      try {
        const res = await fetch("/api/admin/save-background-video", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) {
          setError(`Failed to load video: ${data.error ?? res.status}`);
          return;
        }
        if (data.videoUrl) setCurrentVideoUrl(data.videoUrl);
      } catch (err) {
        setError(`Load error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    load();
  }, []);

  const handleSave = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    setError(null);
    if (!selectedFile) return;

    const token = getAdminToken();
    if (!token) { setError("Not authenticated."); return; }

    setUploading(true);

    try {
      // Step 1: Get a signed upload URL from the server (no file bytes sent here)
      const urlRes = await fetch("/api/admin/get-video-upload-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ filename: selectedFile.name }),
      });
      const urlJson = await urlRes.json();
      if (!urlRes.ok) {
        setError(urlJson.error ?? "Could not get upload URL.");
        return;
      }

      // Step 2: Upload the file directly from the browser to Supabase (bypasses Vercel)
      const uploadRes = await fetch(urlJson.uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": selectedFile.type || "video/mp4",
          "x-upsert": "true",
        },
        body: selectedFile,
      });
      if (!uploadRes.ok) {
        const text = await uploadRes.text();
        setError(`Upload failed (${uploadRes.status}): ${text.slice(0, 200)}`);
        return;
      }

      // Step 3: Save the public URL to the database
      const saveRes = await fetch("/api/admin/save-background-video", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: urlJson.publicUrl }),
      });
      if (!saveRes.ok) {
        const saveJson = await saveRes.json();
        setError(saveJson.error ?? "Failed to save video URL.");
        return;
      }

      setCurrentVideoUrl(urlJson.publicUrl);
      setSelectedFile(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!confirm("Remove the background video?")) return;
    const token = getAdminToken();
    if (!token) return;
    await fetch("/api/admin/remove-background-video", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    setCurrentVideoUrl("");
    setSelectedFile(null);
  };

  if (isLoading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;
  if (!adminUser) return <AdminLayout><div className="p-8 text-red-600">Access denied.</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="max-w-xl p-4 sm:p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Background Video</h1>
        <p className="text-sm text-gray-500 mb-8">
          This video plays behind all banner slides on the homepage hero.
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 text-sm">{error}</div>
        )}
        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-6 text-sm">Background video saved.</div>
        )}

        {currentVideoUrl && (
          <div className="mb-6 rounded-xl overflow-hidden border border-gray-200 bg-black">
            <video key={currentVideoUrl} src={currentVideoUrl}
              className="w-full h-48 object-cover" muted loop autoPlay playsInline />
            <div className="px-4 py-2 bg-gray-50 flex items-center justify-between gap-2">
              <p className="text-xs text-gray-500 truncate">{currentVideoUrl}</p>
              <button type="button" onClick={handleRemove}
                className="text-xs text-red-600 hover:text-red-700 flex-none">Remove</button>
            </div>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Upload video file</label>
            <input type="file" accept="video/mp4,video/webm,video/mov,video/ogg"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-slate-100 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
            />
            {selectedFile && !uploading && (
              <>
                <p className="text-xs text-amber-600 mt-1">{selectedFile.name}</p>
                <video src={URL.createObjectURL(selectedFile)}
                  className="mt-3 w-full h-40 object-cover rounded-lg bg-black" muted controls playsInline />
              </>
            )}
          </div>

          {uploading && (
            <p className="text-sm text-blue-600 font-medium">Uploading...</p>
          )}

          <div className="flex items-center gap-4 pt-2">
            <Button type="submit" disabled={uploading || !selectedFile}>
              {uploading ? "Uploading…" : "Save Video"}
            </Button>
            <Link href="/admin/banners">
              <Button variant="outline" type="button">Back</Button>
            </Link>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}
