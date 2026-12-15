import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { assessmentSections, markTotals } from '../utils/assessmentSections.mjs';
import { Card, Copy, Icon, styles } from './ui';

const sheet = StyleSheet.create({
  tabs: { flexDirection:'row',gap:4,borderRadius:13,borderWidth:1,padding:4 },
  tab: { minHeight:40,flex:1,alignItems:'center',justifyContent:'center',borderRadius:9,paddingHorizontal:6 },
  compact: { paddingVertical:10, paddingHorizontal:12, gap:0 },
  header: { minHeight:42, gap:8 },
  divider: { borderTopWidth:StyleSheet.hairlineWidth },
  row: { minHeight:36, paddingHorizontal:6, paddingVertical:5 },
  name: { flex:1 },
  number: { width:50, textAlign:'right', fontVariant:['tabular-nums'] },
  unpublished: { width:112, textAlign:'right' },
});

function readable(value) {
  return new Intl.NumberFormat(undefined,{ maximumFractionDigits:2 }).format(value);
}

function totalText(total) {
  return total.published ? readable(total.obtained) + ' / ' + readable(total.maximum) + ' · ' + total.percentage + '%'
    : 'Not Published';
}

export function AssessmentSections({ hasLab, marks = [], configurations = [], value, onSelect }) {
  const { theme } = useTheme();
  const [part, setPart] = useState('theory');
  const [open, setOpen] = useState({ theory:'quizzes',lab:'labAssignments' });
  const sections = assessmentSections(part);
  const byId = new Map(marks.map((row) => [row.id,row]));
  const setup = new Map(configurations.map((row) => [row.id,row]));
  const editing = Boolean(onSelect);
  const total = markTotals(sections.flatMap((section) => section.items),byId);

  function switchPart(next) {
    setPart(next);
    if (editing) {
      const first = assessmentSections(next)[0];
      setOpen((current) => ({ ...current,[next]:first.id }));
      onSelect(first.items[0].id);
    }
  }

  return <View style={{ gap:8 }}>
    {hasLab && <View accessibilityRole="tablist" style={[sheet.tabs,{ borderColor:theme.border,backgroundColor:theme.card }]}>
      {[['theory','Theory'],['lab','Lab']].map(([id,label]) => <Pressable key={id} accessibilityRole="tab"
        accessibilityState={{ selected:part === id }} onPress={() => switchPart(id)}
        style={({ pressed }) => [sheet.tab,part === id && { backgroundColor:theme.soft },pressed && { opacity:0.65 }]}>
        <Copy variant="label" color={part === id ? theme.primary : theme.muted}>{label}</Copy>
      </Pressable>)}
    </View>}
    {!editing && <Copy variant="small" muted>{part === 'lab' ? 'Lab' : 'Theory'} total · {totalText(total)}</Copy>}
    {sections.map((section) => {
      const expanded = open[part] === section.id;
      const summary = markTotals(section.items,byId);
      return <Card key={section.id} style={sheet.compact}>
        <Pressable style={[styles.split,sheet.header]} accessibilityRole="button"
          accessibilityState={{ expanded }} onPress={() => setOpen((current) => ({ ...current,[part]:expanded ? null : section.id }))}>
          <View style={sheet.name}>
            <Copy variant="label">{section.title}</Copy>
            {!editing && <Copy variant="small" muted>{totalText(summary)} · {summary.published}/{section.items.length} published</Copy>}
          </View>
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={theme.muted} />
        </Pressable>
        {expanded && <>
          {!editing && <View style={[styles.row,sheet.row,sheet.divider,{ borderColor:theme.border }]}>
            <Copy variant="small" muted style={sheet.name}>Assessment</Copy>
            <Copy variant="small" muted style={sheet.number}>Obtained</Copy>
            <Copy variant="small" muted style={sheet.number}>Max</Copy>
          </View>}
          {section.items.map((item) => {
            const mark = byId.get(item.id);
            const published = markTotals([item],byId).published > 0;
            const selected = editing && item.id === value;
            const rowStyle = [styles.row,sheet.row,sheet.divider,{ borderColor:theme.border },
              selected && { backgroundColor:theme.bg }];
            const fields = <>
              <Copy variant="small" style={sheet.name}>{item.label}</Copy>
              {editing ? <Copy variant="small" muted>{setup.has(item.id) ? 'Max ' + readable(setup.get(item.id).maximum) : 'Needs setup'}</Copy>
                : published ? <>
                  <Copy variant="small" style={sheet.number}>{readable(mark.obtained)}</Copy>
                  <Copy variant="small" muted style={sheet.number}>{readable(mark.maximum)}</Copy>
                </> : <Copy variant="small" muted style={sheet.unpublished}>Not Published</Copy>}
              {editing && <Icon size={15} name={selected ? 'checkmark-circle-outline' : 'chevron-forward'} />}
            </>;
            return editing ? <Pressable key={item.id} style={rowStyle} accessibilityRole="button"
              accessibilityState={{ selected }} onPress={() => onSelect(item.id)}>{fields}</Pressable>
              : <View key={item.id} style={rowStyle} accessible
                accessibilityLabel={item.label + (published ? ', ' + readable(mark.obtained) + ' out of ' + readable(mark.maximum)
                  : ', not published')}>{fields}</View>;
          })}
        </>}
      </Card>;
    })}
  </View>;
}
