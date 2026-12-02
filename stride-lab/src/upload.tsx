import * as React from "react";
import { createRoot } from "react-dom/client";
import { Card, CardTitle, CardDescription } from "./ui/card";

function DropZone({angle, disabled, onFiles, children}) {
  const main = angle === "side";
  const title = main ? "Add your side video and watch file" : angle === "rear" ? "Rear view" : "Front view";
  const input = React.useRef<HTMLInputElement>(null);
  const [hover, setHover] = React.useState(false);

  function dragOver(event) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    setHover(!disabled);
  }
  function drop(event) {
    event.preventDefault();
    setHover(false);
    if (!disabled) onFiles(Array.from(event.dataTransfer.files), angle);
  }

  return <Card className={'file-drop gap-2 p-4 ' + (hover ? 'file-hover' : '')}
      data-drop={angle} onDragOver={dragOver} onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHover(false);
      }} onDrop={drop}>
    <CardTitle className="text-sm">{title}</CardTitle>
    <CardDescription className="text-xs">
      {main ? "Drop a video, a FIT or GPX activity, or both together." : "Drop an optional video for a separate report."}
    </CardDescription>
    <input ref={input} type="file" hidden multiple={main} disabled={disabled}
      aria-label={title} accept={main ? "video/*,.mov,.mp4,.webm,.m4v,.fit,.gpx" : "video/*,.mov,.mp4,.webm,.m4v"}
      onChange={event => {
        const files = Array.from(event.currentTarget.files);
        event.currentTarget.value = "";
        onFiles(files, angle);
      }}/>
    <button type="button" className="browse-files" disabled={disabled}
      onClick={() => input.current?.click()}>{main ? "Choose files" : "Choose video"}</button>
    {children}
  </Card>;
}

function SelectedFile({name, label, angle, disabled}) {
  if (!name) return null;
  return <div className="file-row">
    <span><small>{label}</small><strong title={name}>{name}</strong></span>
    {angle && <button type="button" className="remove" data-preview={angle} disabled={disabled}>Preview</button>}
    <button type="button" className="remove" data-remove={angle || 'activity'} disabled={disabled}
      aria-label={'Remove ' + label.toLowerCase()}>Remove</button>
  </div>;
}

export function mountUploadZones(mainElement, extraElement, onFiles) {
  const main = createRoot(mainElement), extra = createRoot(extraElement);
  return ({files, activityName, disabled}) => {
    const props = {disabled, onFiles};
    main.render(<DropZone angle="side" {...props}>
      <SelectedFile name={files.side} label="Side video" angle="side" disabled={disabled}/>
      <SelectedFile name={activityName} label="Watch activity" disabled={disabled}/>
    </DropZone>);
    extra.render(<>{["rear","front"].map(angle => <DropZone key={angle} angle={angle} {...props}>
      <SelectedFile name={files[angle]} label={angle + " video"} angle={angle} disabled={disabled}/>
    </DropZone>)}</>);
  };
}
