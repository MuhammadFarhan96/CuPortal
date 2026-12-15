import React, { useState } from 'react';
import { Button as NativeButton } from 'react-native';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Field, Heading, Item, Message, Page } from '../../components/ui';
import { useTheme, themeOptions } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useResource } from '../../hooks/useResource';
import { finalNeeded, gpa, numberValue } from '../../utils/academic.mjs';
import { cleanUploads } from '../../services/files';
import { readRecord, put } from '../../services/records';

const numberField = { keyboardType:'decimal-pad' };
export function Calculators() {
  const [mode,setMode] = useState('final');
  const [scheme,setScheme] = useState('theory');
  const [inputs,setInputs] = useState({ target:'',earned:'',weight:'',maximum:'' });
  const [rows,setRows] = useState([{ credits:'',points:'' }]);
  const [result,setResult] = useState(null);
  const action = useAction();
  const policy = useResource(() => readRecord('policies/default'),'calculator.policy',null);
  function change(key,value) { setInputs((current) => ({ ...current,[key]:value })); setResult(null); }
  function compute() {
    if (mode === 'final') {
      const target = numberValue(inputs.target,'Target score',0,100);
      const earned = numberValue(inputs.earned,'Weighted points earned',0,100);
      const weight = numberValue(inputs.weight,'Final exam weight',0.01,100);
      const maximum = numberValue(inputs.maximum,'Final exam maximum',1,1000);
      const needed = finalNeeded(target,earned,weight,maximum);
      return needed > maximum ? 'Target requires ' + needed + '/' + maximum + ' marks, above the exam maximum.'
        : 'You need ' + needed + ' out of ' + maximum + ' marks.';
    }
    const estimate = gpa(rows.map((row) => ({ credits:numberValue(row.credits,'Credit hours',1,200),
      points:numberValue(row.points,'Grade points or GPA',0,4) })));
    return 'Estimated ' + (mode === 'gpa' ? 'GPA' : 'CGPA') + ' · ' + estimate.toFixed(2);
  }
  return <Page><Heading title="Academic calculators" description="Explore estimated scores and grade-point averages." />
    <Chips items={[{ value:'final',label:'Final exam' },{ value:'gpa',label:'GPA' },{ value:'cgpa',label:'CGPA' }]} value={mode}
      onChange={(value) => { setMode(value); setResult(null); action.clear(); }} />
    <Card>
      {mode === 'final' ? <>
        <Chips label="Course type" items={[{ value:'theory',label:'Theory only' },{ value:'lab',label:'Includes lab' }]} value={scheme} onChange={setScheme} />
        {policy.data?.weights?.[scheme]?.final > 0 && <Button title={'Use configured final weight (' + policy.data.weights[scheme].final + '%)'}
          variant="subtle" onPress={() => change('weight',String(policy.data.weights[scheme].final))} />}
        {[['target','Target course score (%)'],['earned','Weighted points earned so far'],['weight','Final exam weight (%)'],
          ['maximum','Maximum marks on the final exam']].map(([key,label]) => <Field key={key} label={label} value={inputs[key]}
            onChangeText={(value) => change(key,value)} {...numberField} />)}
      </> : <>
        {rows.map((row,index) => <Card key={index}>
          <Copy variant="label">{mode === 'gpa' ? 'Course' : 'Semester'} {index + 1}</Copy>
          {[['credits','Credit hours'],['points',mode === 'gpa' ? 'Grade points' : 'Semester GPA']].map(([key,label]) =>
            <Field key={key} label={label} value={row[key]} onChangeText={(value) => {
              setRows((current) => current.map((entry,position) => position === index ? { ...entry,[key]:value } : entry));setResult(null);
            }} {...numberField} />)}
          {rows.length > 1 && <Button title="Remove row" variant="ghost" onPress={() => {
            setRows((current) => current.filter((_,position) => position !== index));setResult(null);
          }} />}
        </Card>)}
        <Button title={mode === 'gpa' ? 'Add course' : 'Add semester'} icon="add" variant="subtle"
          onPress={() => setRows((current) => [...current,{ credits:'',points:'' }])} />
      </>}
      <Button title="Calculate estimate" busy={action.busy} onPress={() => action.run(compute,setResult)} />
      <ErrorText value={action.error} />
    </Card>
    {result && <Message title="Estimated result" description={result} icon="calculator-outline" />}
  </Page>;
}

export function Settings({ navigation }) {
  const { profile,logout } = useAuth();
  const { mode,changeTheme } = useTheme();
  const action = useAction();
  const [cleanup,setCleanup] = useState(null);
  return <Page><Heading title="Settings" />
    <Card><Chips label="Appearance" items={themeOptions.map((value) => ({ value,label:value[0].toUpperCase() + value.slice(1) }))}
      value={mode} onChange={(value) => action.run(changeTheme.bind(null,value),() => put('users/' + profile.id + '/settings/preferences',{ theme:value }))} /></Card>
    <Item title="Clean up interrupted uploads" detail="Remove unlinked or unfinished uploads older than 24 hours."
      icon="cloud-upload-outline" onPress={() => action.run(() => cleanUploads(profile.id),setCleanup)} />
    {cleanup != null && <Copy muted>Removed {cleanup} uploads.</Copy>}
    <Item title="About CuPortal" icon="information-circle-outline" onPress={() => navigation.navigate('About')} />
    <ErrorText value={action.error} />
    <Button title="Sign out" icon="log-out-outline" variant="danger" busy={action.busy} onPress={() => action.run(logout)} />
  </Page>;
}

export function About({ navigation }) {
  const { theme } = useTheme();
  return <Page><Heading title="About CuPortal" />
    <Card><Copy variant="section">CuPortal · 1.0.0</Copy><Copy>Independent Mobile Application Development semester project inspired by academic workflows at COMSATS University Islamabad, Attock Campus.</Copy>
      <Copy muted>The project workspace uses sample academic configurations and fictional records. Use the official university portal for university records and services.</Copy>
      <NativeButton title="Back to settings" color={theme.primary} onPress={() => navigation.goBack()} />
    </Card>
  </Page>;
}
