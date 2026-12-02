import React from 'react';
import { View } from 'react-native';
import { Button, Empty, ListSkeleton, Loading, Notice } from './ui';

export function ResourceState({
  loading,
  error,
  empty,
  reload,
  title = 'Nothing here yet',
  body = 'Check back soon for updates.',
  icon,
  action,
  onAction,
  skeleton,
}: {
  loading: boolean;
  error: string;
  empty?: boolean;
  reload: () => void;
  title?: string;
  body?: string;
  icon?: string;
  action?: string;
  onAction?: () => void;
  skeleton?: 'list' | 'spinner';
}) {
  if (loading) return skeleton === 'list' ? <ListSkeleton /> : <Loading />;
  if (error)
    return (
      <View style={{ gap: 4, marginVertical: 12, paddingHorizontal: 20 }}>
        <Notice text={error} />
        <Button label="Try again" tone="ghost" icon="refresh" onPress={reload} />
      </View>
    );
  if (empty) return <Empty title={title} body={body} icon={icon} action={action} onAction={onAction} />;
  return null;
}
