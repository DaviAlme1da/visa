package br.edu.visa.infraestructure.infraestructure.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            // Desabilita CSRF (APIs REST stateless não precisam)
            .csrf(AbstractHttpConfigurer::disable)

            // Habilita CORS usando o bean CorsConfigurationSource definido abaixo
            .cors(Customizer.withDefaults())

            .authorizeHttpRequests(auth -> auth
                // Libera preflight OPTIONS para todos os paths (necessário para CORS do browser)
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                // Endpoint público — sem autenticação
                .requestMatchers(HttpMethod.POST, "/api/contrato-social/validar").permitAll()

                // Apenas ANALISTA ou ADMIN pode listar processos
                .requestMatchers(HttpMethod.GET, "/api/processos").hasAnyRole("ANALISTA", "ADMIN")

                // Apenas EMPRESA ou ADMIN pode criar processo e fazer upload de documento
                .requestMatchers(HttpMethod.POST, "/api/processos").hasAnyRole("EMPRESA", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/processos/*/documentos").hasAnyRole("EMPRESA", "ADMIN")

                // Qualquer outra rota exige autenticação
                .anyRequest().authenticated()
            )

            // Basic Auth — o front envia Authorization: Basic base64(user:senha)
            .httpBasic(Customizer.withDefaults());

        return http.build();
    }

    /**
     * Fonte de configuração CORS.
     *
     * Ajuste allowedOrigins para os endereços reais do seu front:
     *   - Em dev local: "http://localhost:5500", "http://127.0.0.1:5500"
     *   - Em produção: "https://meusite.com.br"
     *
     * allowCredentials(true) é necessário para que o browser envie
     * o header Authorization junto com as requisições.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();

        // Liste aqui TODOS os origins que o front pode usar
        config.setAllowedOrigins(List.of(
            "http://localhost:5500",
            "http://127.0.0.1:5500",
            "http://localhost:3000",
            "http://localhost:8081"
        ));

        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));

        config.setAllowedHeaders(List.of(
            "Authorization",
            "Content-Type",
            "Accept"
        ));

        // Imprescindível quando o front envia Authorization header
        config.setAllowCredentials(true);

        // Preflight pode ser cacheado por 1 hora no browser
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public UserDetailsService userDetailsService(PasswordEncoder encoder) {
        return new InMemoryUserDetailsManager(
            User.withUsername("empresa")
                .password(encoder.encode("empresa123"))
                .roles("EMPRESA")
                .build(),

            User.withUsername("analista")
                .password(encoder.encode("analista123"))
                .roles("ANALISTA")
                .build(),

            User.withUsername("admin")
                .password(encoder.encode("admin123"))
                .roles("ADMIN")
                .build()
        );
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}