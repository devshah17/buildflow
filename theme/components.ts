import type { Components, Theme } from '@mui/material/styles';

export const themeComponents: Components<Omit<Theme, 'components'>> = {
  MuiAppBar: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: 'rgba(251, 251, 253, 0.82)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        backgroundImage: 'none',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(22, 22, 23, 0.82)',
        }),
      }),
    },
  },
  MuiButton: {
    defaultProps: {
      disableElevation: true,
    },
    styleOverrides: {
      root: {
        borderRadius: 980,
        textTransform: 'none',
        fontWeight: 500,
        letterSpacing: '-0.015em',
        lineHeight: 1.3,
        position: 'relative',
        overflow: 'hidden',
        boxShadow: 'none',
        transition:
          'background-color 200ms cubic-bezier(0.25, 0.1, 0.25, 1), border-color 200ms ease, color 200ms ease, transform 140ms cubic-bezier(0.25, 0.1, 0.25, 1), opacity 160ms ease',
        '&:hover:not(:disabled)': {
          boxShadow: 'none',
        },
        '&:active:not(:disabled)': {
          transform: 'scale(0.98)',
          boxShadow: 'none',
        },
        '&:focus-visible': {
          outline: '2px solid #0071E3',
          outlineOffset: 3,
        },
      },
      sizeSmall: {
        minHeight: 36,
        padding: '6px 18px',
        fontSize: '0.84375rem',
      },
      sizeMedium: {
        minHeight: 42,
        padding: '9px 22px',
        fontSize: '0.9rem',
      },
      sizeLarge: {
        minHeight: 48,
        padding: '12px 28px',
        fontSize: '0.96875rem',
      },
      contained: {
        border: '1px solid rgba(255, 255, 255, 0.18)',
        backgroundImage:
          'linear-gradient(180deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0) 55%)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.32)',
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(115deg, transparent 22%, rgba(255, 255, 255, 0.26) 50%, transparent 78%)',
          transform: 'translateX(-120%)',
          transition: 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: 'none',
        },
        '&:hover:not(:disabled)': {
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.44)',
          '&::after': {
            transform: 'translateX(120%)',
          },
        },
        '&.Mui-disabled': {
          backgroundImage: 'none',
          boxShadow: 'none',
          borderColor: 'transparent',
        },
      },
      outlined: ({ theme }) => ({
        borderWidth: 1,
        borderColor: 'rgba(0, 0, 0, 0.18)',
        backgroundColor: 'rgba(255, 255, 255, 0.72)',
        backdropFilter: 'blur(12px)',
        '&:hover:not(:disabled)': {
          borderColor: theme.palette.primary.main,
          backgroundColor: 'rgba(0, 113, 227, 0.08)',
        },
        ...theme.applyStyles('dark', {
          borderColor: 'rgba(255, 255, 255, 0.24)',
          backgroundColor: 'rgba(255, 255, 255, 0.06)',
          '&:hover:not(:disabled)': {
            borderColor: theme.palette.primary.main,
            backgroundColor: 'rgba(41, 151, 255, 0.14)',
          },
        }),
      }),
      text: {
        borderRadius: 980,
        '&:hover:not(:disabled)': {
          backgroundColor: 'rgba(0, 113, 227, 0.08)',
        },
      },
    },
    variants: [
      {
        props: { variant: 'contained', color: 'primary' },
        style: ({ theme }) => ({
          backgroundColor: '#0071E3',
          '&:hover:not(:disabled)': {
            backgroundColor: '#0077ED',
          },
          ...theme.applyStyles('dark', {
            backgroundColor: '#0071E3',
            '&:hover:not(:disabled)': {
              backgroundColor: '#2997FF',
            },
          }),
        }),
      },
      {
        props: { variant: 'outlined', color: 'primary' },
        style: ({ theme }) => ({
          borderColor: '#0071E3',
          color: '#0071E3',
          '&:hover:not(:disabled)': {
            backgroundColor: '#0071E3',
            color: '#FFFFFF',
            borderColor: '#0071E3',
          },
          ...theme.applyStyles('dark', {
            borderColor: '#2997FF',
            color: '#2997FF',
            '&:hover:not(:disabled)': {
              backgroundColor: '#2997FF',
              color: '#000000',
              borderColor: '#2997FF',
            },
          }),
        }),
      },
    ],
  },
  MuiIconButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: '50%',
        padding: 8,
        transition: 'background-color 180ms ease, color 180ms ease, transform 140ms ease',
        '&:hover:not(:disabled)': {
          backgroundColor: 'rgba(0, 0, 0, 0.06)',
        },
        '&:active:not(:disabled)': {
          transform: 'scale(0.94)',
        },
        ...theme.applyStyles('dark', {
          '&:hover:not(:disabled)': {
            backgroundColor: 'rgba(255, 255, 255, 0.12)',
          },
        }),
      }),
    },
  },
  MuiToggleButton: {
    styleOverrides: {
      root: {
        borderRadius: 980,
        padding: '6px 14px',
        textTransform: 'none',
        fontWeight: 500,
      },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 12,
        backgroundColor: '#FFFFFF',
        transition: 'border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease',
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: 'rgba(0, 0, 0, 0.14)',
        },
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderColor: 'rgba(0, 0, 0, 0.28)',
        },
        '&.Mui-focused': {
          boxShadow: '0 0 0 3.5px rgba(0, 113, 227, 0.2)',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: '#0071E3',
            borderWidth: 1.5,
          },
        },
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(255, 255, 255, 0.06)',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(255, 255, 255, 0.16)',
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(255, 255, 255, 0.32)',
          },
          '&.Mui-focused': {
            boxShadow: '0 0 0 3.5px rgba(41, 151, 255, 0.26)',
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: '#2997FF',
            },
          },
        }),
      }),
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        marginTop: 6,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        border: '1px solid rgba(0, 0, 0, 0.08)',
        boxShadow: '0 18px 44px -10px rgba(0, 0, 0, 0.16), 0 2px 8px rgba(0, 0, 0, 0.04)',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(29, 29, 31, 0.9)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 22px 48px -10px rgba(0, 0, 0, 0.65)',
        }),
      }),
      list: {
        padding: 6,
      },
    },
  },
  MuiPopover: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        border: '1px solid rgba(0, 0, 0, 0.08)',
        boxShadow: '0 18px 44px -10px rgba(0, 0, 0, 0.16)',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(29, 29, 31, 0.92)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 22px 48px -10px rgba(0, 0, 0, 0.65)',
        }),
      }),
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 10,
        padding: '8px 12px',
        marginBottom: 2,
        fontSize: '0.875rem',
        fontWeight: 500,
        transition: 'background-color 140ms ease, color 140ms ease',
        '&:hover': {
          backgroundColor: 'rgba(0, 0, 0, 0.05)',
        },
        '&.Mui-selected': {
          backgroundColor: 'rgba(0, 113, 227, 0.1)',
          color: '#0071E3',
          fontWeight: 600,
          '&:hover': {
            backgroundColor: 'rgba(0, 113, 227, 0.16)',
          },
        },
        ...theme.applyStyles('dark', {
          '&:hover': {
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
          },
          '&.Mui-selected': {
            backgroundColor: 'rgba(41, 151, 255, 0.18)',
            color: '#2997FF',
            '&:hover': {
              backgroundColor: 'rgba(41, 151, 255, 0.26)',
            },
          },
        }),
      }),
    },
  },
  MuiBackdrop: {
    styleOverrides: {
      root: {
        backgroundColor: 'rgba(0, 0, 0, 0.36)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      },
      invisible: {
        backgroundColor: 'transparent',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 22,
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        border: '1px solid rgba(0, 0, 0, 0.08)',
        boxShadow: '0 28px 72px -12px rgba(0, 0, 0, 0.24)',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(28, 28, 30, 0.94)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 32px 80px -12px rgba(0, 0, 0, 0.72)',
        }),
      }),
    },
  },
  MuiDialogTitle: {
    styleOverrides: {
      root: {
        fontWeight: 700,
        fontSize: '1.2rem',
        letterSpacing: '-0.02em',
        padding: '22px 24px 10px',
      },
    },
  },
  MuiDialogContent: {
    styleOverrides: {
      root: {
        padding: '12px 24px 20px',
      },
    },
  },
  MuiDialogActions: {
    styleOverrides: {
      root: {
        padding: '12px 24px 22px',
        gap: 10,
      },
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: ({ theme }) => ({
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(22, 22, 23, 0.94)',
        }),
      }),
    },
  },
  MuiCard: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 20,
        border: `1px solid ${theme.palette.divider}`,
        backgroundImage: 'none',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)',
        ...theme.applyStyles('dark', {
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.35)',
        }),
      }),
    },
  },
  MuiPaper: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: {
        backgroundImage: 'none',
      },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        borderRadius: 980,
        fontWeight: 600,
      },
    },
  },
  MuiTabs: {
    styleOverrides: {
      indicator: {
        height: 3,
        borderRadius: 980,
      },
    },
  },
  MuiTab: {
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
    },
  },
  MuiTextField: {
    defaultProps: {
      size: 'small',
      variant: 'outlined',
    },
  },
  MuiTooltip: {
    defaultProps: {
      arrow: true,
    },
    styleOverrides: {
      tooltip: {
        borderRadius: 10,
        fontSize: '0.75rem',
        fontWeight: 500,
        backdropFilter: 'blur(12px)',
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: ({ theme }) => ({
        padding: '11px 16px',
        borderBottom: `1px solid ${theme.palette.divider}`,
      }),
      head: ({ theme }) => ({
        fontWeight: 600,
        fontSize: '0.75rem',
        letterSpacing: '0.02em',
        color: theme.palette.text.secondary,
        backgroundColor: 'rgba(0, 0, 0, 0.025)',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
        }),
      }),
    },
  },
  MuiTableRow: {
    styleOverrides: {
      root: ({ theme }) => ({
        transition: 'background-color 140ms ease',
        '&.MuiTableRow-hover:hover': {
          backgroundColor: 'rgba(0, 113, 227, 0.04)',
        },
        ...theme.applyStyles('dark', {
          '&.MuiTableRow-hover:hover': {
            backgroundColor: 'rgba(41, 151, 255, 0.08)',
          },
        }),
      }),
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 12,
        transition: 'background-color 160ms ease, color 160ms ease',
        '&.Mui-selected': {
          backgroundColor: 'rgba(0, 113, 227, 0.1)',
          color: '#0071E3',
          '&:hover': {
            backgroundColor: 'rgba(0, 113, 227, 0.15)',
          },
        },
        ...theme.applyStyles('dark', {
          '&.Mui-selected': {
            backgroundColor: 'rgba(41, 151, 255, 0.16)',
            color: '#2997FF',
            '&:hover': {
              backgroundColor: 'rgba(41, 151, 255, 0.24)',
            },
          },
        }),
      }),
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: {
        borderRadius: 16,
        fontWeight: 500,
        backdropFilter: 'blur(12px)',
      },
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: ({ theme }) => ({
        height: 7,
        borderRadius: 980,
        backgroundColor: 'rgba(0, 0, 0, 0.08)',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(255, 255, 255, 0.12)',
        }),
      }),
      bar: {
        borderRadius: 980,
      },
    },
  },
  MuiSwitch: {
    styleOverrides: {
      root: {
        width: 44,
        height: 26,
        padding: 0,
      },
      switchBase: {
        padding: 2,
        transitionDuration: '220ms',
        '&.Mui-checked': {
          transform: 'translateX(18px)',
          color: '#FFFFFF',
          '& + .MuiSwitch-track': {
            backgroundColor: '#34C759',
            opacity: 1,
            border: 0,
          },
        },
      },
      thumb: {
        width: 22,
        height: 22,
        boxShadow: '0 2px 5px rgba(0, 0, 0, 0.2)',
      },
      track: ({ theme }) => ({
        borderRadius: 980,
        backgroundColor: '#D2D2D7',
        opacity: 1,
        transition: 'background-color 220ms ease',
        ...theme.applyStyles('dark', {
          backgroundColor: '#3A3A3C',
        }),
      }),
    },
  },
  MuiPaginationItem: {
    styleOverrides: {
      root: {
        borderRadius: 980,
        fontWeight: 600,
      },
    },
  },
  MuiAvatar: {
    styleOverrides: {
      root: ({ theme }) => ({
        fontWeight: 600,
        backgroundColor: 'rgba(0, 113, 227, 0.12)',
        color: '#0071E3',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(41, 151, 255, 0.2)',
          color: '#2997FF',
        }),
      }),
    },
  },
  MuiSkeleton: {
    styleOverrides: {
      rounded: {
        borderRadius: 14,
      },
      rectangular: {
        borderRadius: 14,
      },
    },
  },
};
