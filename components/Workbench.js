import React, { useState } from 'react';
import { Modal, View } from 'react-native';
import { Button, Card, Chips, Copy, ErrorText, Field, Heading, Item, Message, Page, Feedback, confirm, styles } from './ui';
import { useAction } from '../hooks/useAction';
import { useResource } from '../hooks/useResource';
import { chooseFile } from '../services/files';
import { attachmentDescription } from '../utils/attachments.mjs';

export const options = (rows, key = 'name') => rows.map((row) => ({ value: row.id, label: row[key] || row.id }));
export const choice = (key, label, items, optional = false) => ({
  key, label, items: optional ? [{ value: '', label: 'None' }, ...items] : items,
});
export const field = (key, label, props = {}) => ({ key, label, ...props });

export function Attachment({ value, onChange, progress, required }) {
  const action = useAction();
  return <View style={{ gap: 8 }}>
    <Copy variant="label">{required ? 'Attachment' : 'Optional attachment'}</Copy>
    <Button variant="subtle" icon="attach-outline" title={value?.name || 'Choose a file up to 3 MB'} busy={action.busy}
      onPress={() => action.run(chooseFile, (file) => { if (file) onChange(file); })} />
    <Copy variant="small" muted>{attachmentDescription}</Copy>
    {value && <Button title="Remove selection" variant="ghost" onPress={() => onChange(null)} />}
    {progress != null && <Copy variant="small" muted>Uploading {Math.round(progress * 100)}%</Copy>}
    <ErrorText value={action.error} />
  </View>;
}

export function Editor({ title, fields, initial, onSave, onClose, onDelete, submit = 'Save', children, extraActions }) {
  const [values, setValues] = useState(initial);
  const action = useAction();
  const set = (key, value) => setValues((previous) => ({ ...previous, [key]: value }));
  return <Modal visible animationType="slide" onRequestClose={action.busy ? undefined : onClose}>
    <Page safe>
      <Heading title={title} action={<Button title="Close" variant="ghost" disabled={action.busy} onPress={onClose} />} />
      <Card>
        {fields.filter((entry) => !entry.show || entry.show(values)).map(({ key, label, items, show, ...props }) =>
          items ? <Chips key={key} label={label} items={typeof items === 'function' ? items(values) : items}
            value={typeof values[key] === 'boolean' ? (values[key] ? 'yes' : 'no') : values[key]}
            onChange={(value) => set(key, value)} /> :
            <Field key={key} label={label} value={String(values[key] ?? '')} onChangeText={(value) => set(key, value)} {...props} />)}
        {children ? children(values, set) : null}
        <ErrorText value={action.error} />
        <Button title={submit} busy={action.busy} onPress={() => action.run(() => onSave(values), onClose)} />
        {extraActions?.map(({ title: label, run }) => <Button key={label} title={label} variant="subtle" disabled={action.busy}
          onPress={() => action.run(() => run(values), onClose)} />)}
        {onDelete && <Button title="Delete record" icon="trash-outline" variant="danger" disabled={action.busy}
          onPress={() => confirm('Delete record?', 'This action cannot be undone.', () => action.run(onDelete, onClose))} />}
      </Card>
    </Page>
  </Modal>;
}

export function Workbench({ title, description, load, resourceKey = title, fields, initial = {}, save,
  remove, titleFor = (row) => row.name || row.title || row.id, detailFor, statusFor, search = true, children, createLabel = 'Add', icon,
  showRecord, editorChildren, extraActions }) {
  const resource = useResource(load, resourceKey);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('');
  const rows = resource.data.filter((row) => (!showRecord || showRecord(row)) &&
    [titleFor(row), detailFor?.(row), row.email].some((value) => String(value || '').toLowerCase().includes(filter.trim().toLowerCase())));
  function close() { setSelected(null); resource.refresh(); }
  return <Page refresh={resource.refresh} refreshing={resource.loading}>
    <Heading title={title} description={description} action={save && <Button title={createLabel} icon="add" onPress={() => setSelected({ ...initial })} />} />
    {children}
    {search && <Field placeholder="Search records" value={filter} onChangeText={setFilter} />}
    <Feedback resource={resource} />
    {!resource.loading && !resource.error && rows.length === 0 && resource.data.length > 0 && <Message title="No matching records" />}
    {rows.map((row) => <Item key={row.id} title={titleFor(row)} detail={detailFor?.(row)} status={statusFor?.(row)} icon={icon}
      onPress={save ? () => setSelected(row) : undefined} />)}
    {selected && <Editor title={selected.id ? 'Edit ' + titleFor(selected) : createLabel} initial={selected} fields={fields}
      onClose={close} onSave={save} onDelete={selected.id && remove ? () => remove(selected) : undefined}
      extraActions={extraActions} children={editorChildren} />}
  </Page>;
}
