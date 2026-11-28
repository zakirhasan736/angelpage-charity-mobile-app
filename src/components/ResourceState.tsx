import React from 'react';
import { View } from 'react-native';
import { Button, Empty, Loading, Notice } from './ui';

export function ResourceState({
  loading,
  error,
  empty,
  reload,
  title = 'Nothing here yet',
  body = 'Check back soon for updates.',
}: {
  loading: boolean;
  error: string;
  empty?: boolean;
  reload: () => void;
  title?: string;
  body?: string;
}) {
  if (loading) return <Loading />;
  if (error)
    return (
      <View style={{ gap: 12, marginBottom: 16 }}>
        <Notice text={error} />
        <Button label="Try again" tone="ghost" onPress={reload} />
      </View>
    );
  if (empty) return <Empty title={title} body={body} />;
  return null;
}
