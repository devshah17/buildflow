'use client';

import * as React from 'react';
import Link from 'next/link';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import MuiLink from '@mui/material/Link';
import Typography from '@mui/material/Typography';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsNavProps {
  items: BreadcrumbItem[];
}

/**
 * Accessible breadcrumb navigation bar built with Next.js links and MUI typography.
 */
export function BreadcrumbsNav({ items }: BreadcrumbsNavProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <Breadcrumbs
      aria-label="breadcrumb"
      maxItems={4}
      itemsAfterCollapse={2}
      sx={{
        fontSize: '0.8125rem',
        minWidth: 0,
        '& .MuiBreadcrumbs-ol': { flexWrap: 'nowrap', overflow: 'hidden' },
        '& .MuiBreadcrumbs-li': { minWidth: 0 },
      }}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        if (isLast || !item.href) {
          return (
            <Typography
              key={`${item.label}-${index}`}
              color={isLast ? 'text.primary' : 'text.secondary'}
              variant="body2"
              noWrap
              sx={{ fontWeight: isLast ? 600 : 400, maxWidth: { xs: 140, sm: 220, md: 'none' } }}
            >
              {item.label}
            </Typography>
          );
        }

        return (
          <MuiLink
            key={`${item.label}-${index}`}
            component={Link}
            href={item.href}
            underline="hover"
            color="text.secondary"
            variant="body2"
            noWrap
            sx={{ display: 'block', maxWidth: { xs: 100, sm: 180, md: 'none' } }}
          >
            {item.label}
          </MuiLink>
        );
      })}
    </Breadcrumbs>
  );
}
