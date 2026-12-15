import React, { useEffect, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Heading, Item, Message, Page } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useResource } from '../../hooks/useResource';
import { fetchCampus, subscribeCampus } from '../../services/campus';
import { announcementsDb } from '../../services/firebase';
import { feeds, put, userOfferings, watchList } from '../../services/records';
import { ComposeNotice } from '../admin/Management';

export function Inbox() {
  const { profile } = useAuth();
  const classes = useResource(() => userOfferings(profile),profile.id + ':inbox');
  const [messages,setMessages] = useState({});
  const [read,setRead] = useState([]);
  const [campus,setCampus] = useState([]);
  const [problem,setProblem] = useState(null);
  const [view,setView] = useState('Inbox');
  const action = useAction();
  const channels = feeds(profile,['faculty','student'].includes(profile.role) ? classes.data : []);
  const key = channels.join(',');
  useEffect(() => {
    setMessages({});
    setProblem(null);
    const stop = key.split(',').map((channel) => watchList('feeds/' + channel + '/items',[],(rows) => {
      setMessages((current) => ({ ...current,[channel]:rows.map((row) => ({ ...row,key:channel + '_' + row.id })) }));
    },setProblem));
    stop.push(watchList('users/' + profile.id + '/readNotices',[],setRead,setProblem,300));
    stop.push(subscribeCampus(setCampus,setProblem));
    return () => stop.forEach((unsubscribe) => unsubscribe());
  },[profile.id,key]);
  const readKeys = new Set(read.map((row) => row.id));
  const items = Object.values(messages).flat().sort((a,b) => (b.at?.toMillis() || 0) - (a.at?.toMillis() || 0));
  const campusItems = campus.map((row) => ({ ...row,key:'campus_' + row.id }));
  const visible = view === 'Campus' ? campusItems : items.filter((row) => view !== 'Unread' || !readKeys.has(row.key));
  async function refresh() {
    await classes.refresh();
    if (announcementsDb) await action.run(fetchCampus,setCampus);
  }
  async function mark(row) {
    await put('users/' + profile.id + '/readNotices/' + row.key,{ at:serverTimestamp() });
    setRead((current) => [...current,{ id:row.key }]);
  }
  return <Page refresh={refresh} refreshing={classes.loading || action.busy}>
    <Heading title="Updates" description="Class, portal and campus announcements." />
    <Chips items={announcementsDb ? ['Inbox','Unread','Campus'] : ['Inbox','Unread']} value={view} onChange={setView} />
    <ErrorText value={problem?.message || action.error || classes.error?.message} />
    {!visible.length && <Message title={view === 'Unread' ? 'You’re caught up' : 'No announcements'} icon="notifications-outline" />}
    {visible.map((row) => <Item key={row.key} title={row.title} icon="notifications-outline" status={readKeys.has(row.key) ? undefined : 'Unread'}
      detail={row.at?.toDate?.().toLocaleString() || (typeof row.at === 'number' ? new Date(row.at).toLocaleString() : undefined)}>
      <Copy>{row.body}</Copy>
      {!readKeys.has(row.key) && <Button title="Mark as read" variant="ghost" onPress={() => action.run(() => mark(row))} />}
    </Item>)}
    {['admin','departmentHead','faculty'].includes(profile.role) && <ComposeNotice profile={profile} classes={classes.data} onSent={refresh} />}
  </Page>;
}
