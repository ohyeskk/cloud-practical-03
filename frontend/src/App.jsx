import { useState, useEffect } from "react";

const API = "http://localhost:5000/api";

export default function App() {
  const [currentFolder, setCurrentFolder] = useState("");
  const [targetFolder, setTargetFolder] = useState("");
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("");

  const loadDrive = async (folder = currentFolder) => {
    const res = await fetch(`${API}/drive?folder=${encodeURIComponent(folder)}`);
    const data = await res.json();
    setFolders(data.folders || []);
    setFiles(data.files || []);
  };

  useEffect(() => {
    loadDrive(currentFolder);
  }, [currentFolder]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setStatus("Getting presigned URL...");

    const folderToUse = targetFolder.trim() || currentFolder;
    const res = await fetch(`${API}/upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        folderName: folderToUse,
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
      }),
    });

    const { uploadUrl } = await res.json();
    setStatus("Uploading directly to S3...");

    await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });

    setStatus("Uploaded!");
    setFile(null);
    loadDrive(currentFolder);
  };

  const handleDownload = async (key) => {
    const res = await fetch(`${API}/download?key=${encodeURIComponent(key)}`);
    const { downloadUrl } = await res.json();
    window.open(downloadUrl, "_blank");
  };

  return (
    <div style={{ maxWidth: 600, margin: "40px auto", fontFamily: "sans-serif" }}>
      <h2>S3 Drive</h2>

      <form onSubmit={handleUpload} style={{ marginBottom: 24, display: "flex", gap: 8 }}>
        <input
          type="text"
          placeholder="Folder name (e.g. docs)"
          value={targetFolder}
          onChange={(e) => setTargetFolder(e.target.value)}
        />
        <input type="file" onChange={(e) => setFile(e.target.files[0])} />
        <button type="submit">Upload</button>
      </form>
      {status && <p>{status}</p>}

      <div style={{ marginBottom: 12 }}>
        <strong>Current Path:</strong> /{currentFolder}{" "}
        {currentFolder && (
          <button onClick={() => setCurrentFolder("")}>Back to Root</button>
        )}
      </div>

      <ul>
        {folders.map((f) => (
          <li key={f}>
            <button onClick={() => setCurrentFolder(f)}>📁 {f}</button>
          </li>
        ))}
        {files.map((item) => (
          <li key={item.key}>
            📄 {item.key}{" "}
            <button onClick={() => handleDownload(item.key)}>Open</button>
          </li>
        ))}
      </ul>
    </div>
  );
}