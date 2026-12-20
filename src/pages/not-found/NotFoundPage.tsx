import { Button, Container, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <Container maxWidth="md">
      <Stack
        spacing={3}
        sx={{
          minHeight: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="h2" component="h1">
          404
        </Typography>

        <Typography variant="h6">Сторінку не знайдено</Typography>

        <Button component={Link} to="/" variant="contained">
          На головну
        </Button>
      </Stack>
    </Container>
  );
}
