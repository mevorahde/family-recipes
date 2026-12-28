import { photoList } from '../lib/photo-list';
import { useState } from 'react';
import { prepareRecipeImage, selectedPhoto } from '../lib/image-import';
import { transcribeRecipeImage } from '../lib/family-features';
import { cleanRecipeText, type TextCleanup } from '../lib/recipe-text-cleanup';
import TextCleanupSummary from './TextCleanupSummary';

export default function ImageRecipeImporter({ disabled, onUseText, onBusyChange, onDraftChange, transcribe = transcribeRecipeImage }: {
  disabled: boolean;
  onUseText: (text: string) => void;
  onBusyChange: (busy: boolean) => void;
  onDraftChange: (hasDraft: boolean) => void;
  transcribe?: (base64: string) => Promise<string>;
}) {
  const [image, setImage] = useState<{ preview: string; imageBase64: string } | null>(null);
  const [top, setTop] = useState(0);
  const [bottom, setBottom] = useState(0);
  const [paired, setPaired] = useState(false);
  const [text, setText] = useState('');
  const [hasResult, setHasResult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stage, setStage] = useState('');
  const [cleanup, setCleanup] = useState<TextCleanup | null>(null);
  function working(value: boolean) { setBusy(value); onBusyChange(value); }
  async function choose(file?: File) {
    if (!file) return;
    setTop(0); setBottom(0); working(true); setError(''); setStage('Opening photo…');
    setImage(null); setText(''); setHasResult(false); setCleanup(null); onDraftChange(true);
    try { setImage(await prepareRecipeImage(file)); setStage('Photo ready. It hasn’t been sent yet.'); }
    catch (caught) { setStage(''); setError(caught instanceof Error ? caught.message : 'Couldn’t open this photo.'); onDraftChange(false); }
    finally { working(false); }
  }
  async function read() {
    if (!image || busy) return;
    working(true); setError(''); setStage('Reading your photo… this can take a moment.');
    try {
      const cleaned = cleanRecipeText(await transcribe(await selectedPhoto(image, top, bottom)));
      const list = photoList(cleaned.text);
      setPaired(list.paired); setCleanup({ ...cleaned, text: list.text }); setText(list.text); setHasResult(true); setStage('Text ready. Check it against the photo before adding it.');
    }
    catch (caught) { setStage(''); setError(caught instanceof Error ? caught.message : 'Couldn’t read this photo. Please try again.'); }
    finally { working(false); }
  }
  function clear() { setImage(null); setText(''); setHasResult(false); setCleanup(null); setError(''); setStage(''); onDraftChange(false); }
  return <section className="image-import import-section" aria-labelledby="image-import-heading" aria-busy={busy}>
    <h2 id="image-import-heading">Start with a photo</h2>
    <p>Use a clear photo or screenshot of a printed or handwritten recipe. Import one page at a time.</p>
    <label className="image-file-label">Recipe photo (JPG, PNG, WebP; up to 10 MB)
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || disabled || Boolean(image)} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void choose(file); }} />
    </label>
    <p className="import-privacy">Selecting a photo only previews it here. “Read photo” sends only the selected area to Google for text recognition. We don’t save the photo in the cookbook.</p>
    <p role="status">{stage}</p>
    {error && <p className="error" role="alert">{error}</p>}
    {image && <>
      <p>Move the sliders to hide ads or notes. Only the bright area will be read.</p>
      <div className="photo-selection">
        <img className="recipe-photo-preview" src={image.preview} alt="Selected recipe photo for checking the transcription" />
        <div aria-hidden="true" style={{ top: 0, height: top + '%' }} />
        <div aria-hidden="true" style={{ bottom: 0, height: bottom + '%' }} />
      </div>
      <fieldset className="photo-trim" disabled={disabled || busy}>
        <legend>Trim photo</legend>
        <label>Hide top ({top}%)<input type="range" min="0" max="95" value={top}
          onChange={event => setTop(Math.min(event.target.valueAsNumber, 95 - bottom))} /></label>
        <label>Hide bottom ({bottom}%)<input type="range" min="0" max="95" value={bottom}
          onChange={event => setBottom(Math.min(event.target.valueAsNumber, 95 - top))} /></label>
        <button type="button" className="recipe-button" disabled={!top && !bottom}
          onClick={() => { setTop(0); setBottom(0); }}>Show whole photo</button>
      </fieldset>
      <div className="recipe-form-actions">
        <button className="recipe-button" type="button" disabled={busy || disabled} onClick={() => void read()}>{busy ? 'Reading…' : text ? 'Read photo again' : 'Read photo'}</button>
        <button className="recipe-button" type="button" disabled={busy || disabled} onClick={clear}>Discard photo</button>
      </div>
      {hasResult && <div className="image-review">
        <h3>Check the recipe text</h3>
        <p>Handwriting can be misread. Double-check ingredient amounts, fractions, temperatures, and cooking times. Nothing is saved yet.</p>
        <TextCleanupSummary cleanup={cleanup} />
        {paired && <p role="status"><strong>Check the amounts.</strong> Two amounts and ingredient names were separated in the photo text. We paired them in order. Check both against the photo.</p>}
        <p>Lines starting with a dash appear as bullets in the saved recipe.</p>
        <label>Text from the photo<textarea rows={12} spellCheck lang="en" value={text} disabled={busy || disabled} onChange={(event) => setText(event.target.value)} /></label>
        <button type="button" className="recipe-button recipe-button-primary" disabled={busy || disabled || !text.trim()} onClick={() => { onUseText(text.trim()); clear(); }}>Add text to recipe</button>
        <p>This adds to any recipe text you’ve already entered and suggests any missing details. Check the fields below, then save when ready.</p>
      </div>}
    </>}
  </section>;
}
