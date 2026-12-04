import * as React from 'react';
import Card, { type CardProps } from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Divider from '@mui/material/Divider';

export interface AppCardProps extends Omit<CardProps, 'title'> {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  noPadding?: boolean;
}

/**
 * Reusable bordered card surface with optional header and content padding control.
 */
export function AppCard({
  title,
  subtitle,
  action,
  noPadding = false,
  children,
  ...rest
}: AppCardProps) {
  return (
    <Card {...rest}>
      {title || subtitle || action ? (
        <>
          <CardHeader
            title={title}
            subheader={subtitle}
            action={action}
            sx={{
              flexWrap: 'wrap',
              gap: 1,
              '& .MuiCardHeader-content': { minWidth: 0 },
              '& .MuiCardHeader-action': {
                m: 0,
                alignSelf: 'center',
                maxWidth: '100%',
              },
            }}
            slotProps={{
              title: { variant: 'h6' },
              subheader: { variant: 'body2' },
            }}
          />
          <Divider />
        </>
      ) : null}
      {noPadding ? children : <CardContent>{children}</CardContent>}
    </Card>
  );
}
