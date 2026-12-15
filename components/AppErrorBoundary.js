import React from 'react';
import { Button, Message, Page } from './ui';

export class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  restart = () => this.setState({ failed: false });

  render() {
    if (!this.state.failed) return this.props.children;
    return <Page safe>
      <Message title="This screen could not load" description="Return to the portal and try again."
        icon="alert-circle-outline" action={<Button title="Restart portal" onPress={this.restart} />} />
    </Page>;
  }
}
