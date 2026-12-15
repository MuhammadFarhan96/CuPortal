import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Card, Copy, Icon } from './ui';

const sheet = StyleSheet.create({
  grid:{ gap:10 },
  row:{ flexDirection:'row',gap:10 },
  cell:{ flex:1,minWidth:0 },
  card:{ padding:12,borderRadius:16,gap:7 },
  iconRow:{ flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:4 },
  icon:{ width:34,height:34,borderRadius:11,alignItems:'center',justifyContent:'center' },
  shadow:{ elevation:1,shadowColor:'#152B50',shadowOpacity:0.07,shadowRadius:6,shadowOffset:{ width:0,height:2 } },
});

function TileIcon({ icon, tone, link }) {
  const { theme } = useTheme();
  const colors = {
    blue:[theme.soft,theme.primary],
    teal:[theme.goodBg,theme.good],
    amber:[theme.warnBg,theme.warn],
    rose:[theme.dangerBg,theme.danger],
  };
  const [backgroundColor,color] = colors[tone] || colors.blue;
  return <View style={sheet.iconRow}>
    <View style={[sheet.icon,{ backgroundColor }]}><Icon name={icon} size={19} color={color} /></View>
    {link && <Icon name="chevron-forward" size={14} color={theme.muted} />}
  </View>;
}

function Tile({ item, onSelect }) {
  const { theme } = useTheme();
  const { title, subtitle, icon, tone, value } = item;
  if (!onSelect) return <Card style={[sheet.cell,sheet.card]}>
    <TileIcon icon={icon} tone={tone} />
    <Copy variant="section">{value}</Copy>
    <Copy muted variant="small">{title}</Copy>
  </Card>;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={title} accessibilityHint={subtitle}
    activeOpacity={0.72} onPress={() => onSelect(item)}
    style={[sheet.cell,sheet.shadow,sheet.card,{ borderWidth:1,borderColor:theme.border,backgroundColor:theme.card }]}>
    <TileIcon icon={icon} tone={tone} link />
    <Copy variant="label">{title}</Copy>
    <Copy variant="small" muted>{subtitle}</Copy>
  </TouchableOpacity>;
}

export function PortalGrid({ items, onSelect }) {
  return <View style={sheet.grid}>
    {Array.from({ length:Math.ceil(items.length / 2) },(_, index) => {
      const pair = items.slice(index * 2,index * 2 + 2);
      return <View key={pair[0].id} style={sheet.row}>
        {pair.map((item) => <Tile key={item.id} item={item} onSelect={onSelect} />)}
        {pair.length === 1 && <View style={sheet.cell} />}
      </View>;
    })}
  </View>;
}
