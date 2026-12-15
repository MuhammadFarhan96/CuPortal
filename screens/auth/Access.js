import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Switch, TouchableHighlight, TouchableWithoutFeedback, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Brand } from '../../components/Brand';
import { Button, Card, Copy, ErrorText, Field, Icon, IconTile, Message, Page, styles } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useAction } from '../../hooks/useAction';
import { isStudentEmail, roles, validEmail } from '../../models/portal.mjs';
import { errorText, recover, resendVerification } from '../../services/authentication';
import { configured } from '../../services/firebase';
import { firebaseMode } from '../../config/firebaseConfig';
import { demoIdentities } from '../../models/demoAccess.mjs';

const usernameAutofill = Platform.select({
  ios: { textContentType:'username' },
  default: { autoComplete:'username', importantForAutofill:'yes' },
});
const passwordAutofill = Platform.select({
  ios: { textContentType:'password' },
  default: { autoComplete:'current-password', importantForAutofill:'yes' },
});

const hero = StyleSheet.create({
  panel: { backgroundColor: '#101D3B', borderRadius: 24, padding: 20, gap: 18, overflow: 'hidden' },
  orbit: { position: 'absolute', width: 230, height: 230, borderRadius: 115, borderWidth: 1,
    borderColor: '#354970', right: -125, bottom: -125 },
});

export function Welcome({ navigation }) {
  const { theme } = useTheme();
  return <Page safe>
    <View style={hero.panel}>
      <View style={hero.orbit} /><View style={[hero.orbit, { right: -100, bottom: -142 }]} />
      <Brand />
      <View style={{ gap: 7 }}>
        <Copy variant="eyebrow" color="#FAD481">COMSATS ATTOCK CAMPUS</Copy>
        <Copy variant="hero" color="#FFFFFF">Your campus,{ '\n' }in one place.</Copy>
        <Copy color="#BACAF0">Choose your portal to continue.</Copy>
      </View>
    </View>
    <View style={{ gap: 8 }}>
      {Object.entries(roles).map(([role, entry]) => <TouchableHighlight key={role} accessibilityRole="button"
        onPress={() => navigation.navigate('SignIn', { role })} underlayColor={theme.soft}
        style={{ borderRadius: 15, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card }}>
        <View style={[styles.row, { paddingVertical: 9, paddingHorizontal: 12 }]}>
          <IconTile name={entry.icon} color={theme.dark ? undefined : entry.tint} />
          <View style={{ flex: 1, gap: 2 }}><Copy variant="label">{entry.label}</Copy>
            <Copy variant="small" muted>{entry.description}</Copy></View>
          <Icon name="chevron-forward" size={16} color={theme.muted} />
        </View>
      </TouchableHighlight>)}
    </View>
    <Copy muted variant="small" style={{ textAlign: 'center' }}>Independent university project</Copy>
  </Page>;
}

export function SignIn({ navigation, route }) {
  const { role } = route.params;
  const { login } = useAuth();
  const action = useAction();
  const demoEmail = firebaseMode === 'emulator' && role === 'student' ? 'demo1@cuiatk.edu.pk' : demoIdentities[role];
  const secureKey = 'cuportal.demoLogin.' + firebaseMode + '.' + role;
  const [email, setEmail] = useState(demoEmail);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [show, setShow] = useState(false);
  const edited = useRef(false);
  const isDemoEmail = email.trim().toLowerCase() === demoEmail;
  const selected = roles[role];

  useEffect(() => {
    let active = true;
    edited.current = false;
    setEmail(demoEmail);
    setPassword('');
    setRemember(false);
    SecureStore.getItemAsync(secureKey).then((value) => {
      if (!value || !active || edited.current) return;
      const saved = JSON.parse(value);
      if (saved.email === demoEmail && typeof saved.password === 'string') {
        setPassword(saved.password);
        setRemember(true);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [demoEmail, secureKey]);

  function changeEmail(value) {
    edited.current = true;
    if (remember && isDemoEmail && value.trim().toLowerCase() !== demoEmail) setPassword('');
    setEmail(value);
  }

  function rememberDemo(value) {
    edited.current = true;
    setRemember(value);
    if (!value) void SecureStore.deleteItemAsync(secureKey).catch(() => {});
  }

  function submit() {
    return action.run(async () => {
      if (!validEmail(email)) throw new Error('Enter a valid email address.');
      if (role === 'student' && !isStudentEmail(email)) throw new Error('Use your @cuiatk.edu.pk email address.');
      if (!password) throw new Error('Enter your CuPortal password.');
      await login(role, email, password);
      if (remember && isDemoEmail) {
        await SecureStore.setItemAsync(secureKey, JSON.stringify({ email:demoEmail,password }), {
          keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        }).catch(() => {});
      }
    });
  }
  return <Page>
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={hero.panel}><Brand compact /><Copy variant="title" color="#FFFFFF">{selected.label} sign-in</Copy>
        <Copy color="#BACAF0">{role === 'student' ? 'Use your authorized campus email address.' : 'Use your administrator-authorized account.'}</Copy></View>
    </TouchableWithoutFeedback>
    {!configured ? <Message title="Firebase setup required" icon="settings-outline"
      description="Add your Firebase project configuration or connect the local demo emulators. See docs/FIREBASE_SETUP.md." /> :
      <Card>
        <Field label="Email address" value={email} onChangeText={changeEmail} keyboardType="email-address"
          {...usernameAutofill} autoCapitalize="none" placeholder={role === 'student' ? 'name@cuiatk.edu.pk' : 'name@example.com'} />
        <Field label="CuPortal password" value={password} onChangeText={(value) => { edited.current = true; setPassword(value); }}
          secret={!show} autoCapitalize="none" {...passwordAutofill} onSubmitEditing={submit} />
        {isDemoEmail && <View style={styles.split}>
          <Copy variant="small" muted style={{ flex:1 }}>Remember demo login on this device</Copy>
          <Switch accessibilityLabel="Remember demo login on this device" value={remember} onValueChange={rememberDemo} />
        </View>}
        <View style={styles.split}><Button title={show ? 'Hide password' : 'Show password'} variant="ghost" onPress={() => setShow(!show)} />
          <Button title="Forgot password?" variant="ghost" onPress={() => navigation.navigate('Reset', { email, role })} /></View>
        <ErrorText value={action.error} /><Button title="Sign in" icon="arrow-forward" busy={action.busy} onPress={submit} />
        <Copy variant="small" muted>Use the password issued for CuPortal.</Copy>
      </Card>}
  </Page>;
}

export function PasswordReset({ route }) {
  const { role } = route.params;
  const [email, setEmail] = useState(route.params.email);
  const [sent, setSent] = useState(false);
  const action = useAction();
  return <Page><Card>
    <IconTile name="mail-outline" /><Copy variant="title">Reset password</Copy>
    <Copy muted>Enter your CuPortal email to request a recovery link.</Copy>
    <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
    <ErrorText value={action.error} />
    {sent ? <Copy accessibilityRole="alert">If this address has an account, check your inbox for a recovery link.</Copy> : null}
    <Button title="Send recovery link" busy={action.busy} onPress={() => action.run(async () => {
      if (!validEmail(email) || (role === 'student' && !isStudentEmail(email))) throw new Error('Enter the email for this portal.');
      try { await recover(email); } catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
      setSent(true);
    })} />
  </Card></Page>;
}

export function AccessGate() {
  const { user, profile, selected, problem, refresh, logout, demoAccessRole } = useAuth();
  const action = useAction();
  const [sent, setSent] = useState(false);
  let title = 'Academic access unavailable';
  let detail = 'An administrator must authorize your CuPortal profile.';
  if (!user.emailVerified && !demoAccessRole) {
    title = 'Verify your email';
    detail = 'Open the verification link sent to ' + user.email + ', then check again.';
  } else if (profile && selected && selected !== profile.role) {
    title = 'Choose your authorized portal';
    detail = 'This account belongs to the ' + (roles[profile.role]?.label || 'assigned') + ' portal.';
  } else if (profile?.active === false) {
    title = 'Account inactive';
    detail = 'Contact the CuPortal administrator to review your authorization.';
  } else if (problem) detail = errorText(problem);
  return <Page safe><View style={hero.panel}><Brand /></View>
    <Message title={title} description={detail} icon="shield-checkmark-outline" />
    <Card><ErrorText value={action.error} />
      {sent && <Copy>Verification email requested.</Copy>}
      <Button title="Check again" onPress={() => action.run(refresh)} busy={action.busy} />
        {!user.emailVerified && !demoAccessRole && <Button title="Resend verification email" variant="subtle" disabled={action.busy}
        onPress={() => action.run(resendVerification, () => setSent(true))} />}
      <Button title="Sign out" variant="ghost" disabled={action.busy} onPress={() => action.run(logout)} />
    </Card>
  </Page>;
}
