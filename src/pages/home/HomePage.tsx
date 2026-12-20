import { Container, Stack, Typography } from '@mui/material';

export function HomePage() {
  return (
    <Container maxWidth="md">
      <Stack
        spacing={2}
        sx={{
          minHeight: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="h2" component="h1">
          Flare
        </Typography>

        <Typography variant="h6" color="text.secondary">
          Музична стримінгова платформа
        </Typography>

        <Typography variant="body2" color="text.secondary">
          Вебзастосунок у розробці
        </Typography>
      </Stack>
    </Container>
  );
}
