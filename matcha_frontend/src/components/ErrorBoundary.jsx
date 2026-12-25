import { Component } from 'react';
import PageMessage from './PageMessage';
import { Button } from './ui/Button';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error(error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <PageMessage title="This page stopped working" actions={<Button onClick={() => window.location.reload()}>Reload the page</Button>}>
        Reloading usually fixes it. Anything you already submitted is saved.
      </PageMessage>
    );
  }
}
