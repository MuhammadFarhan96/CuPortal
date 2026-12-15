import React from 'react';
import { View } from 'react-native';
import { Button, Card, Copy, Feedback, Heading, IconTile, Item, Page, styles } from '../../components/ui';
import { Brand } from '../../components/Brand';
import { useAuth } from '../../context/AuthContext';
import { useResource } from '../../hooks/useResource';
import { roles } from '../../models/portal.mjs';
import { readRecord } from '../../services/records';

export function Profile({ navigation }) {
  const { profile,demoAccessRole } = useAuth();
  const department = useResource(() => profile.departmentId ? readRecord('departments/' + profile.departmentId) : null,profile.id,null);
  return <Page refresh={department.refresh} refreshing={department.loading}>
    <Heading title="My profile" />
    <Card><View style={styles.row}><IconTile name="person-outline" /><View style={{ flex:1 }}>
      <Copy variant="section">{profile.name}</Copy><Copy muted>{roles[profile.role].label}</Copy></View></View></Card>
    <Item title="Email address" detail={profile.email} icon="mail-outline" />
    {profile.departmentId && <Item title="Department" detail={department.data?.name || '—'} icon="business-outline" />}
    {profile.role === 'student' && <>
      <Item title="Registration number" detail={profile.registration} icon="id-card-outline" />
      <Item title="Degree program" detail={profile.program} icon="school-outline" />
      {profile.campus && <Item title="Campus" detail={profile.campus} icon="location-outline" />}
      {profile.batch && <Item title="Batch" detail={profile.batch} icon="calendar-outline" />}
      {!demoAccessRole && (profile.semester || profile.section) && <Item title="Semester and section"
        detail={[profile.semester,profile.section].filter(Boolean).join(' · ')} icon="albums-outline" />}
      <Button title="View student ID" icon="id-card-outline" onPress={() => navigation.navigate('StudentId')} />
    </>}
    <Feedback resource={department} />
  </Page>;
}

export function StudentId() {
  const { profile } = useAuth();
  const department = useResource(() => profile.departmentId ? readRecord('departments/' + profile.departmentId) : null,profile.id,null);
  return <Page><Heading title="Digital student ID" />
    <View style={{ backgroundColor:'#101D3B',borderRadius:24,overflow:'hidden',padding:22,gap:18 }}>
      <View style={styles.split}><Brand compact /><Copy variant="eyebrow" color="#FAD481">STUDENT ID</Copy></View>
      <View style={{ height:1,backgroundColor:'#445576' }} />
      <View style={styles.row}><IconTile name="person-outline" color="#FFFFFF" background="#284369" /><View style={{ flex:1 }}>
        <Copy color="#FFFFFF" variant="title">{profile.name}</Copy><Copy color="#B9CBF4">{profile.registration}</Copy></View></View>
      <Copy color="#FFFFFF">{[profile.program,profile.batch].filter(Boolean).join(' · ')}</Copy>
      <Copy color="#B9CBF4">{[department.data?.name,profile.campus].filter(Boolean).join(' · ')}</Copy>
      <Copy color="#B9CBF4" variant="small">{profile.email}</Copy>
      <Copy color="#FAD481" variant="small">Academic project demonstration card</Copy>
    </View>
    <Feedback resource={department} />
  </Page>;
}
