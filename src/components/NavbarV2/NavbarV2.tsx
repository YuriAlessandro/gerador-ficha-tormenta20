import React, { useMemo, useState } from 'react';
import {
  Box,
  Stack,
  IconButton,
  Button,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  useTheme,
  useMediaQuery,
  Link,
  Tooltip,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import ArchitectureIcon from '@mui/icons-material/Architecture';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import BookIcon from '@mui/icons-material/Book';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import MapIcon from '@mui/icons-material/Map';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';
import AutoStoriesIcon from '@mui/icons-material/AutoStories';
import PetsIcon from '@mui/icons-material/Pets';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import GroupIcon from '@mui/icons-material/Group';
import WhatshotIcon from '@mui/icons-material/Whatshot';
import BrowseGalleryIcon from '@mui/icons-material/BrowseGallery';
import FilterDramaIcon from '@mui/icons-material/FilterDrama';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import InstagramIcon from '@mui/icons-material/Instagram';
import DynamicFeedIcon from '@mui/icons-material/DynamicFeed';
import FavoriteIcon from '@mui/icons-material/Favorite';
import logoFichasDeNimb from '@/assets/images/logoFichasDeNimbSmall.svg';
import SantaHat from '@/premium/components/Christmas/SantaHat';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import UserMenu from '../Auth/UserMenu';

// Helper to check if click should open in new tab
const shouldOpenInNewTab = (event: React.MouseEvent): boolean =>
  event.ctrlKey || event.metaKey || event.button === 1;

interface NavbarV2Props {
  onClickMenu: () => void;
  onClickToLink: (link: string) => void;
}

interface NavMenuItem {
  label: string;
  link: string;
  icon: React.ReactNode;
  isExternal?: boolean;
  requireAuth?: boolean;
}

interface NavCategory {
  label: string;
  items?: NavMenuItem[];
  link?: string;
  requireAuth?: boolean;
}

export const buildNavCategories = (isAuthenticated: boolean): NavCategory[] => {
  const jogarItems: NavMenuItem[] = [];
  if (isAuthenticated) {
    jogarItems.push(
      {
        label: 'Personagens',
        link: '/meus-personagens',
        icon: <GroupIcon fontSize='small' />,
      },
      {
        label: 'Ameaças',
        link: '/meus-personagens?tab=ameacas',
        icon: <PetsIcon fontSize='small' />,
      }
    );
  }
  jogarItems.push(
    {
      label: 'Mesa Virtual',
      link: '/mesas',
      icon: <TableRestaurantIcon fontSize='small' />,
    },
    {
      label: 'Wyrt',
      link: '/wyrt',
      icon: <DynamicFeedIcon fontSize='small' />,
    }
  );

  return [
    {
      label: 'Jogar',
      items: jogarItems,
    },
    {
      label: 'Ferramentas',
      items: [
        {
          label: 'Rolador de Recompensas',
          link: '/recompensas',
          icon: <AttachMoneyIcon fontSize='small' />,
        },
        {
          label: 'Criar Item Superior',
          link: '/itens-superiores',
          icon: <ArchitectureIcon fontSize='small' />,
        },
        {
          label: 'Criar Item Mágico',
          link: '/itens-magicos',
          icon: <AutoFixHighIcon fontSize='small' />,
        },
      ],
    },
    {
      label: 'Comunidade',
      items: [
        {
          label: 'Bestiário',
          link: '/bestiario',
          icon: <AutoStoriesIcon fontSize='small' />,
        },
        {
          label: 'Builds',
          link: '/builds',
          icon: <AccountTreeIcon fontSize='small' />,
        },
      ],
    },
    {
      label: 'Enciclopédia',
      items: [
        {
          label: 'Raças',
          link: '/database/raças',
          icon: <GroupIcon fontSize='small' />,
        },
        {
          label: 'Classes',
          link: '/database/classes',
          icon: <WhatshotIcon fontSize='small' />,
        },
        {
          label: 'Origens',
          link: '/database/origens',
          icon: <BrowseGalleryIcon fontSize='small' />,
        },
        {
          label: 'Divindades',
          link: '/database/divindades',
          icon: <FilterDramaIcon fontSize='small' />,
        },
        {
          label: 'Poderes',
          link: '/database/poderes',
          icon: <LocalFireDepartmentIcon fontSize='small' />,
        },
        {
          label: 'Magias',
          link: '/database/magias',
          icon: <AutoFixHighIcon fontSize='small' />,
        },
      ],
    },
    {
      label: 'Consulta',
      items: [
        {
          label: 'Grimório de bolso',
          link: '/grimorio',
          icon: <MenuBookIcon fontSize='small' />,
        },
        {
          label: 'Caverna do Saber',
          link: '/caverna-do-saber',
          icon: <BookIcon fontSize='small' />,
        },
        {
          label: 'Mapa de Arton',
          link: '/mapadearton',
          icon: <MapIcon fontSize='small' />,
        },
      ],
    },
  ];
};

const NavbarV2: React.FC<NavbarV2Props> = ({ onClickMenu, onClickToLink }) => {
  const theme = useTheme();
  const { isAuthenticated } = useAuth();
  const { isSupporter } = useSubscription();
  const isMobile = useMediaQuery(theme.breakpoints.down('xl'));
  const navCategories = useMemo(
    () => buildNavCategories(isAuthenticated),
    [isAuthenticated]
  );
  const [anchorEls, setAnchorEls] = useState<{
    [key: string]: HTMLElement | null;
  }>({});

  const handleMenuOpen = (
    event: React.MouseEvent<HTMLElement>,
    category: string
  ) => {
    setAnchorEls((prev) => ({ ...prev, [category]: event.currentTarget }));
  };

  const handleMenuClose = (category: string) => {
    setAnchorEls((prev) => ({ ...prev, [category]: null }));
  };

  const handleItemClick = (
    event: React.MouseEvent,
    item: NavMenuItem,
    category: string
  ) => {
    // For external links, let browser handle it
    if (item.isExternal) {
      handleMenuClose(category);
      return;
    }

    // For middle-click or Ctrl+click, let browser handle opening in new tab
    if (shouldOpenInNewTab(event)) {
      handleMenuClose(category);
      return;
    }

    // For regular clicks, use SPA navigation
    event.preventDefault();
    handleMenuClose(category);
    onClickToLink(item.link);
  };

  const handleLinkClick = (
    event: React.MouseEvent,
    link: string,
    category?: string
  ) => {
    // For middle-click or Ctrl+click, let browser handle opening in new tab
    if (shouldOpenInNewTab(event)) {
      if (category) handleMenuClose(category);
      return;
    }

    // For regular clicks, use SPA navigation
    event.preventDefault();
    if (category) handleMenuClose(category);
    onClickToLink(link);
  };

  return (
    <Box
      className='navbar-v2'
      sx={{
        width: isMobile ? '90%' : '70%',
        m: 2,
        p: { xs: 1.5, md: 2 },
        backgroundColor: 'primary.main',
        borderRadius: '0.75rem',
        color: 'primary.contrastText',
        zIndex: 2,
        boxShadow: `0 4px 15px ${theme.palette.primary.main}4D`,
      }}
    >
      <Stack
        direction='row'
        spacing={2}
        sx={{
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
        }}
      >
        <Box
          sx={{
            flexDirection: 'row',
            display: 'flex',
          }}
        >
          {/* Left side: Menu button */}
          <IconButton
            onClick={onClickMenu}
            sx={{ color: 'inherit' }}
            aria-label='Abrir menu'
          >
            <MenuIcon />
          </IconButton>

          {/* Center: Logo and Dropdowns */}
          <Stack
            direction='row'
            spacing={{ xs: 1, md: 3 }}
            sx={{
              alignItems: 'center',
            }}
          >
            {/* Logo */}
            <Link
              href='/'
              onClick={(e) => handleLinkClick(e, '')}
              underline='none'
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                fontFamily: 'Tfont, serif',
                fontWeight: 600,
                fontSize: '1.25rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                color: 'inherit !important',
                '&:hover': {
                  opacity: 0.9,
                },
              }}
            >
              <Box
                sx={{
                  position: 'relative',
                  width: { xs: 28, md: 32 },
                  height: { xs: 28, md: 32 },
                }}
              >
                <Box
                  component='img'
                  src={logoFichasDeNimb}
                  alt='Fichas de Nimb'
                  sx={{ display: 'block', width: '100%', height: '100%' }}
                />
                <SantaHat />
              </Box>
              Fichas de Nimb
            </Link>

            {/* Dropdown Menus - Desktop only */}
            {!isMobile && (
              <Stack direction='row' spacing={0.5} sx={{ ml: 2 }}>
                {navCategories.map((category) => {
                  if (category.requireAuth && !isAuthenticated) return <span />;
                  if ((category.items?.length || 0) > 0) {
                    return (
                      <React.Fragment key={category.label}>
                        <Button
                          onClick={(e) => handleMenuOpen(e, category.label)}
                          endIcon={<KeyboardArrowDownIcon />}
                          sx={{
                            color: 'inherit',
                            textTransform: 'none',
                            fontWeight: 500,
                            px: 1.5,
                            '&:hover': {
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                            },
                          }}
                        >
                          {category.label}
                        </Button>
                        <Menu
                          anchorEl={anchorEls[category.label]}
                          open={Boolean(anchorEls[category.label])}
                          onClose={() => handleMenuClose(category.label)}
                          disableScrollLock
                          transformOrigin={{
                            horizontal: 'left',
                            vertical: 'top',
                          }}
                          anchorOrigin={{
                            horizontal: 'left',
                            vertical: 'bottom',
                          }}
                          slotProps={{
                            paper: {
                              sx: {
                                borderRadius: 2,
                                mt: 1,
                                minWidth: 180,
                                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                              },
                            },
                            list: {
                              sx: { py: 0.5 },
                            },
                          }}
                        >
                          {category.items?.map((item, index) => (
                            <React.Fragment key={item.label}>
                              <MenuItem
                                component='a'
                                href={item.link}
                                target={item.isExternal ? '_blank' : undefined}
                                rel={
                                  item.isExternal
                                    ? 'noopener noreferrer'
                                    : undefined
                                }
                                onClick={(e: React.MouseEvent) =>
                                  handleItemClick(e, item, category.label)
                                }
                                sx={{
                                  py: 1,
                                  textDecoration: 'none',
                                  color: 'inherit',
                                  '&:hover': {
                                    backgroundColor: `${theme.palette.primary.main}14`,
                                  },
                                }}
                              >
                                <ListItemIcon sx={{ minWidth: 36 }}>
                                  {item.icon}
                                </ListItemIcon>
                                <ListItemText primary={item.label} />
                                {item.isExternal && (
                                  <OpenInNewIcon
                                    fontSize='small'
                                    sx={{ ml: 1, opacity: 0.5 }}
                                  />
                                )}
                              </MenuItem>
                              {index < (category.items?.length || 0) - 1 && (
                                <Divider sx={{ my: 0.5 }} />
                              )}
                            </React.Fragment>
                          ))}
                        </Menu>
                      </React.Fragment>
                    );
                  }

                  return (
                    <Button
                      key={category.label}
                      component='a'
                      href={category.link || '/'}
                      onClick={(e: React.MouseEvent) =>
                        handleLinkClick(e, category.link || '', category.label)
                      }
                      sx={{
                        color: 'inherit',
                        textTransform: 'none',
                        fontWeight: 500,
                        px: 1.5,
                        '&:hover': {
                          backgroundColor: 'rgba(255, 255, 255, 0.1)',
                        },
                      }}
                    >
                      {category.label}
                    </Button>
                  );
                })}
              </Stack>
            )}
          </Stack>
        </Box>

        {/* Right side: Instagram + User menu */}
        <Stack
          direction='row'
          spacing={1}
          sx={{
            alignItems: 'center',
            ml: 'auto',
          }}
        >
          {/* Support CTA - desktop only, non-supporters */}
          {!isMobile && !isSupporter && (
            <Button
              component='a'
              href='/apoiar'
              onClick={(e: React.MouseEvent) => handleLinkClick(e, '/apoiar')}
              startIcon={<FavoriteIcon />}
              size='small'
              sx={{
                background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)',
                color: '#000',
                fontWeight: 600,
                textTransform: 'none',
                px: 2,
                borderRadius: 2,
                whiteSpace: 'nowrap',
                '&:hover': {
                  background:
                    'linear-gradient(135deg, #FFA500 0%, #FF8C00 100%)',
                  transform: 'scale(1.05)',
                },
                transition: 'all 0.3s ease',
              }}
            >
              Apoiar
            </Button>
          )}
          {/* Instagram - hide on mobile */}
          {!isMobile && (
            <Tooltip title='Siga-nos no Instagram'>
              <IconButton
                component='a'
                href='https://instagram.com/fichasdenimb'
                target='_blank'
                rel='noopener noreferrer'
                sx={{
                  color: 'inherit',
                  '&:hover': {
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  },
                }}
                aria-label='Instagram @fichasdenimb'
              >
                <InstagramIcon />
              </IconButton>
            </Tooltip>
          )}
          <UserMenu isMobile={isMobile} />
        </Stack>
      </Stack>
    </Box>
  );
};

export default NavbarV2;
