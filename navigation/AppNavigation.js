import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createDrawerNavigator, DrawerToggleButton } from '@react-navigation/drawer';
import { Brand } from '../components/Brand';
import { Icon } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { roles } from '../models/portal.mjs';
import { AccessGate, PasswordReset, SignIn, Welcome } from '../screens/auth/Access';
import { Accounts, Audit, Catalog, Classes, Enrollment, Locks, TeacherAttendanceAdmin, TimetableAdmin } from '../screens/admin/Management';
import { Policy, ResultsAdmin } from '../screens/admin/ResultsAdmin';
import { ExamSchedule } from '../screens/exam/Exams';
import { LeaveScreen, StaffOverview } from '../screens/departmentHead/Staff';
import { Gradebook } from '../screens/faculty/Gradebook';
import { Coursework } from '../screens/faculty/Coursework';
import { Results, StudentRecords } from '../screens/student/Academics';
import { Dashboard, MyClasses } from '../screens/common/Dashboard';
import { Workspace } from '../screens/common/Workspace';
import { Inbox } from '../screens/common/Inbox';
import { Profile, StudentId } from '../screens/common/Profile';
import { Schedule } from '../screens/common/Schedule';
import { About, Calculators, Settings } from '../screens/common/Tools';

const Root = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const Drawer = createDrawerNavigator();
const Exams = () => <Schedule exams />;
const Attendance = (props) => <StudentRecords {...props} fixedView="attendance" />;
const Marks = (props) => <StudentRecords {...props} fixedView="marks" />;
const Assignments = (props) => <Coursework {...props} fixedView="assignments" />;
const Materials = (props) => <Coursework {...props} fixedView="materials" />;

const shared = { Profile, About };
const routeSets = {
  admin:{ Accounts,Audit,Catalog,Classes,Enrollment,Locks,TeacherAttendanceAdmin,TimetableAdmin,ExamSchedule,Gradebook,Policy,ResultsAdmin },
  exam:{ ExamSchedule },
  departmentHead:{ Leave:LeaveScreen,StaffOverview },
  faculty:{ Gradebook,Coursework,Leave:LeaveScreen,StaffOverview,Timetable:Schedule,Examinations:Exams },
  student:{ Attendance,Marks,Assignments,Materials,StudentRecords,Coursework,Results,Timetable:Schedule,Examinations:Exams,StudentId,Calculators },
};
const titles = {
  Attendance:'Attendance', Marks:'Marks', Assignments:'Assignments', Materials:'Lecture materials',
  Profile:'My profile', StudentId:'Student ID', About:'About', Accounts:'Accounts', Audit:'Audit history', Catalog:'Academic catalog',
  Classes:'Teaching assignments', Enrollment:'Enrollment', Gradebook:'Academic records', Exams:'Examinations',
  Locks:'Academic locks', ExamSchedule:'Examination date sheets', TeacherAttendanceAdmin:'Teacher attendance',
  TimetableAdmin:'Manage timetable', Policy:'Grading policy', ResultsAdmin:'Manage results', Coursework:'Coursework',
  StaffOverview:'Faculty attendance', Leave:'Leave management', Timetable:'Timetable',
  Examinations:'Examinations', StudentRecords:'Academic records', Results:'Results', Calculators:'Calculators',
};

function PortalTabs() {
  const { profile } = useAuth();
  const { theme } = useTheme();
  const academic = ['student','faculty'].includes(profile.role);
  const icons = { Home:'home-outline', 'My classes':'school-outline', Workspace:'grid-outline', Updates:'notifications-outline' };
  return <Tabs.Navigator screenOptions={({ route }) => ({
    headerShown:false, tabBarActiveTintColor:theme.primary, tabBarInactiveTintColor:theme.muted,
    tabBarStyle:{ backgroundColor:theme.card,borderTopColor:theme.border },
    tabBarLabelStyle:{ fontWeight:'700',fontSize:11 },
    tabBarIcon:({ color,size }) => <Icon name={icons[route.name]} color={color} size={size} />,
  })}>
    <Tabs.Screen name="Home" component={Dashboard} />
    {academic && <Tabs.Screen name="My classes" component={MyClasses} />}
    <Tabs.Screen name="Workspace" component={Workspace} />
    <Tabs.Screen name="Updates" component={Inbox} />
  </Tabs.Navigator>;
}

function PortalDrawer() {
  const { profile } = useAuth();
  const { theme } = useTheme();
  return <Drawer.Navigator screenOptions={({ navigation }) => ({
    headerStyle:{ backgroundColor:theme.card },headerTintColor:theme.ink,
    headerTitleStyle:{ fontWeight:'800',fontSize:17 },headerTitleAlign:'left',drawerActiveTintColor:theme.primary,drawerActiveBackgroundColor:theme.soft,
    drawerInactiveTintColor:theme.ink,drawerStyle:{ backgroundColor:theme.card },
    headerLeft:() => <DrawerToggleButton tintColor={theme.ink} />,
    headerRight:() => <Pressable accessibilityRole="button" accessibilityLabel="Open my profile"
      style={({ pressed }) => ({ width:48,height:48,alignItems:'center',justifyContent:'center',opacity:pressed ? 0.65 : 1 })} onPress={() => navigation.navigate('Profile')}><Icon name="person-circle-outline" /></Pressable>,
  })}>
    <Drawer.Screen name="Portal" component={PortalTabs} options={{ title:roles[profile.role].label + ' portal',
      drawerLabel:'Portal',drawerIcon:({ color }) => <Icon color={color} name="home-outline" /> }} />
    <Drawer.Screen name="Settings" component={Settings}
      options={{ drawerIcon:({ color }) => <Icon color={color} name="settings-outline" /> }} />
  </Drawer.Navigator>;
}

export function AppNavigation() {
  const { user,profile,approved,loading } = useAuth();
  const { theme } = useTheme();
  const navTheme = theme.dark ? DarkTheme : DefaultTheme;
  if (loading && !approved) return <View style={navigationStyles.splash}>
    <Brand /><ActivityIndicator color="#FFFFFF" accessibilityLabel="Loading CuPortal" />
  </View>;
  return <NavigationContainer theme={{ ...navTheme,colors:{ ...navTheme.colors,background:theme.bg,card:theme.card,
    primary:theme.primary,text:theme.ink,border:theme.border,notification:theme.danger } }}>
    <Root.Navigator screenOptions={{ headerTintColor:theme.ink,headerStyle:{ backgroundColor:theme.card },headerTitleStyle:{ fontWeight:'800',fontSize:17 },headerBackButtonDisplayMode:'minimal' }}>
      {approved ? <Root.Group navigationKey={profile.id + ':' + profile.role}>
        <Root.Screen name="PortalHome" component={PortalDrawer} options={{ headerShown:false }} />
        {Object.entries({ ...shared,...routeSets[profile.role] }).map(([name,component]) => <Root.Screen key={name}
          name={name} component={component} options={{ title:titles[name] || name }} />)}
      </Root.Group> : user ? <Root.Screen name="AccessGate" component={AccessGate} options={{ headerShown:false }} /> :
        <Root.Group navigationKey="signed-out">
          <Root.Screen name="Welcome" component={Welcome} options={{ headerShown:false }} />
          <Root.Screen name="SignIn" component={SignIn} options={({ route }) => ({ title:roles[route.params.role].label })} />
          <Root.Screen name="Reset" component={PasswordReset} options={{ title:'Password recovery' }} />
        </Root.Group>}
    </Root.Navigator>
  </NavigationContainer>;
}

const navigationStyles = StyleSheet.create({
  splash:{ flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#101D3B',gap:22 },
});
