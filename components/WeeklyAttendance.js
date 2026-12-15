import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Card, Copy, Icon, Item, Progress, Status, styles } from './ui';
import { useTheme } from '../context/ThemeContext';
import { dayKey } from '../utils/academic.mjs';
import { attendanceLabels, attendanceSummary, groupAttendance, partLabel } from '../utils/attendance.mjs';

const tone = { present: 'good', absent: 'danger', leave: 'warn', cancelled: 'warn', notMarked: 'neutral' };

export function AttendanceStatus({ value }) {
  return <Status value={attendanceLabels[value] || attendanceLabels.notMarked} tone={tone[value] || 'neutral'} />;
}

export function WeekPicker({ weeks, value, onChange }) {
  const { theme } = useTheme();
  return <View style={{ gap: 7 }}>
    <Copy variant="label">Teaching week</Copy>
    <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator>
      <View style={[styles.row, { paddingBottom: 5, gap: 7 }]}>
        {weeks.map((week) => {
          const selected = value === week.number;
          return <Pressable key={week.number} accessibilityRole="button" accessibilityState={{ selected }}
            onPress={() => onChange(week.number)}
            style={{ paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1,
              borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.soft : theme.card }}>
            <Copy variant="label" color={selected ? theme.primary : theme.ink}>Week {week.number}</Copy>
          </Pressable>;
        })}
      </View>
    </ScrollView>
  </View>;
}

export function AttendanceTotals({ rows, label, threshold }) {
  const summary = attendanceSummary(rows);
  const low = summary.rate != null && Number.isFinite(threshold) && summary.rate < threshold;
  const metrics = [['Conducted', summary.conducted], ['Attended', summary.attended], ['Missed', summary.missed]];
  return <Card>
    <Progress label={label} value={summary.rate} caution={low} />
    <View style={styles.split}>
      {metrics.map(([name, value]) => <View key={name} style={{ flex: 1, gap: 2 }}>
        <Copy variant="section">{value}</Copy><Copy variant="small" muted>{name}</Copy>
      </View>)}
    </View>
    {summary.leave > 0 && <Copy variant="small" muted>Leave · {summary.leave}</Copy>}
    {low && <Copy variant="label" accessibilityRole="alert">Below the {threshold}% attendance threshold</Copy>}
  </Card>;
}

export function WeeklyAttendance({ weeks, rows, parts, threshold, editDay, unit = 'Lecture' }) {
  const [expanded, setExpanded] = useState({});
  const { groups, outside } = groupAttendance(weeks, rows);
  return <>
    {(parts || ['all']).map((part) => <AttendanceTotals key={part}
      label={part === 'all' ? 'Attendance rate' : partLabel(part) + ' attendance'}
      rows={part === 'all' ? rows : rows.filter((row) => row.part === part)} threshold={threshold} />)}
    {groups.map((week) => <WeekCard key={week.number} week={week} parts={parts} editDay={editDay} unit={unit}
      open={Boolean(expanded[week.number])} toggle={() => setExpanded((current) => ({
        ...current, [week.number]: !current[week.number],
      }))} />)}
    {outside.length > 0 && <Card><Copy variant="section">Attendance outside teaching weeks</Copy>
      {outside.map((row) => <AttendanceRow key={row.id} row={row} editDay={editDay} unit={unit} />)}
    </Card>}
  </>;
}

function WeekCard({ week, parts, open, toggle, editDay, unit }) {
  const { theme } = useTheme();
  const future = week.start > dayKey();
  const totals = attendanceSummary(week.rows);
  return <Card>
    <Pressable accessibilityRole="button" accessibilityLabel={'Week ' + week.number + ' attendance'}
      accessibilityState={{ expanded: open }} onPress={toggle} style={[styles.split, { minHeight: 44 }]}>
      <View style={{ flex: 1, gap: 3 }}>
        <Copy variant="section">Week {week.number}</Copy>
        <Copy muted variant="small">{week.start} – {week.end}</Copy>
      </View>
      {future || !week.rows.length ? <AttendanceStatus value="notMarked" /> :
        <Copy variant="small" muted>{totals.attended}/{totals.conducted} attended</Copy>}
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={17} color={theme.muted} />
    </Pressable>
    {open && (parts || ['all']).map((part) => {
      const rows = part === 'all' ? week.rows : week.rows.filter((row) => row.part === part);
      return <View key={part} style={{ gap: 7 }}>
        {part !== 'all' && <Copy variant="label">{partLabel(part)}</Copy>}
        {rows.length ? rows.map((row) => <AttendanceRow key={row.id} row={row} editDay={editDay} unit={unit} />) :
          <Copy variant="small" muted>Not Marked · No {unit === 'Lecture' ? 'lectures' : 'days'} recorded</Copy>}
      </View>;
    })}
  </Card>;
}

function AttendanceRow({ row, editDay, unit }) {
  const label = row.part ? unit + ' ' + (row.slot ?? 1) : row.day;
  const context = row.part ? [row.day, row.course, row.section, row.note] : [row.note];
  return <Item title={label} detail={context.filter(Boolean).join(' · ')} icon="calendar-outline"
    onPress={editDay && row.day <= dayKey() ? () => editDay(row) : undefined}>
    <AttendanceStatus value={row.status} />
  </Item>;
}
