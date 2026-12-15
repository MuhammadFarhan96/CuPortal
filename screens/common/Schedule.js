import React, { useState } from 'react';
import { Card, Chips, Copy, Feedback, Heading, Item, Message, Page } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useResource } from '../../hooks/useResource';
import { coursePath, readList, userOfferings } from '../../services/records';
import { campusWeekday, dayKey } from '../../utils/academic.mjs';

const weekdays = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

export async function scheduleData(profile,kind) {
  const classes = await userOfferings(profile);
  return (await Promise.all(classes.map(async (row) => (await readList(coursePath(row.id,kind)))
    .map((entry) => ({ ...entry,course:row.title,code:row.code,section:row.section,key:row.id + ':' + entry.id }))))).flat();
}

export function Schedule({ exams = false }) {
  const { profile } = useAuth();
  const [period,setPeriod] = useState('Today');
  const resource = useResource(() => scheduleData(profile,exams ? 'papers' : 'timetable'),profile.id + ':' + exams);
  const today = campusWeekday();
  const days = [1,2,3,4,5,6,0];
  const activeDays = period === 'Today' ? [today] : days;
  const papers = resource.data.filter((row) => period !== 'Upcoming' || row.day >= dayKey())
    .sort((a,b) => (a.day + a.start).localeCompare(b.day + b.start));
  return <Page refresh={resource.refresh} refreshing={resource.loading}>
    <Heading title={exams ? 'Examination date sheet' : 'Timetable'}
      description={exams ? 'Published papers for your classes.' : 'Your daily and weekly class schedule.'} />
    <Chips items={exams ? ['Upcoming','All'] : ['Today','Week']} value={exams && period === 'Today' ? 'Upcoming' : period} onChange={setPeriod} />
    <Feedback resource={resource} />
    {exams ? papers.filter((row) => period === 'All' || row.day >= dayKey()).map((row) => <Item key={row.key} title={row.course}
      detail={[row.code,row.type,row.section].join(' · ')} icon="calendar-outline">
      <Copy variant="label">{row.day} · {row.start}–{row.end} PKT</Copy><Copy muted>Room {row.room} · {row.teacher}</Copy>
    </Item>) : activeDays.map((index) => {
      const rows = resource.data.filter((slot) => slot.weekday === index).sort((a,b) => a.start.localeCompare(b.start));
      return <Card key={index}><Copy variant="section">{weekdays[index]}</Copy>
        {!rows.length ? <Copy muted>No classes scheduled.</Copy> : rows.map((row) => <Item key={row.key} title={row.course}
          detail={row.start + '–' + row.end + ' · ' + row.room + ' · ' + row.part} icon="time-outline" />)}
      </Card>;
    })}
    {exams && !resource.loading && resource.data.length > 0 && period !== 'All' && !papers.some((row) => row.day >= dayKey()) &&
      <Message title="No upcoming examinations" />}
  </Page>;
}
