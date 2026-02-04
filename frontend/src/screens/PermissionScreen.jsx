export function PermissionScreen({ onGranted, onRequest, error }) {
  const handleClick = async () => {
    const stream = await onRequest();
    if (stream) onGranted();
  };

  return (
    <div className="screen permission-screen">
      <div className="panel">
        <h1>DivUNO</h1>
        <p className="tagline">Play UNO with video. Minimal. Luxe.</p>
        <p className="muted">
          We need camera and microphone so you can see and talk to others at your table.
        </p>
        {error && (
          <div className="error">
            {error}
            <p className="muted error-hint">
              For network play, the host should run <code className="code-inline">npm run dev:https</code> in the frontend folder, then share the <strong>https://</strong> URL so others can use camera and mic.
            </p>
          </div>
        )}
        <button type="button" className="primary" onClick={handleClick}>
          Allow camera & microphone
        </button>
      </div>
    </div>
  );
}
