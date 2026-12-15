import React from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Copy, Heading, IconTile } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const tones = ['blue','teal','amber','rose'];

const tasks = {
  admin:[
    ['Accounts','Accounts','Users and access','people-outline'],
    ['Catalog','Academic Catalog','Courses and departments','albums-outline'],
    ['Classes','Teaching Assignments','Faculty and sections','school-outline'],
    ['Enrollment','Enrollment','Manage class rosters','person-add-outline'],
    ['TimetableAdmin','Timetable','Manage class schedules','time-outline'],
    ['Gradebook','Academic Records','Attendance and marks','stats-chart-outline'],
    ['Locks','Academic Locks','Control editing windows','lock-closed-outline'],
    ['TeacherAttendanceAdmin','Teacher Attendance','Review staff records','checkbox-outline'],
    ['ExamSchedule','Examination Date Sheets','Schedule and publish','calendar-outline'],
    ['ResultsAdmin','Semester Results','Review and publish','ribbon-outline'],
    ['Policy','Grading Policy','Weights and thresholds','options-outline'],
    ['Audit','Audit History','Review administrative changes','shield-checkmark-outline'],
  ],
  exam:[
    ['ExamSchedule','Examination Date Sheets','Schedule and publish','calendar-outline'],
    ['Profile','My Profile','Account details','person-outline'],
  ],
  departmentHead:[
    ['StaffOverview','Faculty Attendance','Review department records','people-outline'],
    ['Leave','Leave Requests','Review staff requests','file-tray-outline'],
    ['Profile','My Profile','Account details','person-outline'],
  ],
  faculty:[
    ['Gradebook','Gradebook','Attendance, marks and reports','stats-chart-outline'],
    ['Coursework','Coursework','Assignments and lecture files','folder-open-outline'],
    ['Timetable','Teaching Timetable','Weekly teaching schedule','time-outline'],
    ['Examinations','Examination Date Sheet','Published exam schedule','calendar-outline'],
    ['StaffOverview','My Attendance','View staff attendance','checkbox-outline'],
    ['Leave','Leave Requests','Apply and track requests','file-tray-outline'],
    ['Profile','My Profile','Account details','person-outline'],
  ],
  student:[
    ['Attendance','Attendance','Weekly class records','checkmark-done-outline'],
    ['Marks','Marks','Theory and lab scores','stats-chart-outline'],
    ['Assignments','Assignments','Deadlines and submissions','clipboard-outline'],
    ['Materials','Lecture Materials','Notes and resources','folder-open-outline'],
    ['Timetable','Class Timetable','Weekly class schedule','time-outline'],
    ['Examinations','Examination Date Sheet','Exam dates and rooms','calendar-outline'],
    ['Results','Semester Results','Published grades and GPA','ribbon-outline'],
    ['Calculators','Academic Calculators','Estimate grades and GPA','calculator-outline'],
    ['StudentId','Digital Student ID','View your student card','id-card-outline'],
    ['Updates','Notifications','Academic and campus updates','notifications-outline'],
  ],
};

export function workspaceActions(role) {
  return tasks[role].map(([id,title,subtitle,icon],index) => ({ id,title,subtitle,icon,tone:tones[index % tones.length] }));
}

const layout = StyleSheet.create({
  list:{ flex:1 },
  content:{ width:'100%',maxWidth:660,alignSelf:'center',paddingTop:16 },
  heading:{ marginBottom:14 },
  row:{ justifyContent:'space-between',marginBottom:12 },
  card:{ width:'48%',paddingHorizontal:11,paddingTop:10,paddingBottom:8,gap:5,borderRadius:17,borderWidth:1,
    elevation:2,shadowColor:'#101D3B',shadowOpacity:0.1,shadowRadius:5,shadowOffset:{ width:0,height:2 } },
});

export function Workspace({ navigation }) {
  const { profile } = useAuth();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const titleLines = fontScale > 1.35 ? 3 : 2;
  const cardHeight = 76 + Math.ceil((20 * titleLines + 36) * Math.max(1,fontScale));
  const colors = {
    blue:[theme.soft,theme.primary],
    teal:[theme.goodBg,theme.good],
    amber:[theme.warnBg,theme.warn],
    rose:[theme.dangerBg,theme.danger],
  };

  return <FlatList
    testID="workspace-grid"
    data={workspaceActions(profile.role)}
    numColumns={2}
    initialNumToRender={6}
    keyExtractor={(item) => item.id}
    style={[layout.list,{ backgroundColor:theme.bg }]}
    contentContainerStyle={[layout.content,{ paddingLeft:16 + insets.left,paddingRight:16 + insets.right,
      paddingBottom:Math.max(8,insets.bottom) }]}
    columnWrapperStyle={layout.row}
    ListHeaderComponentStyle={layout.heading}
    ListHeaderComponent={<Heading title="Workspace" />}
    renderItem={({ item }) => {
      const [background,color] = colors[item.tone];
      return <Pressable testID={'workspace-' + item.id}
        accessibilityRole="button" accessibilityLabel={item.title} accessibilityHint={item.subtitle}
        onPress={() => navigation.navigate(item.id)}
        style={({ pressed }) => [layout.card,{ height:cardHeight,borderColor:theme.border,
          backgroundColor:pressed ? theme.soft : theme.card }]}>
        <IconTile name={item.icon} background={background} color={color} />
        <Copy variant="label" numberOfLines={titleLines}>{item.title}</Copy>
        <Copy variant="small" muted numberOfLines={2}>{item.subtitle}</Copy>
      </Pressable>;
    }}
  />;
}
