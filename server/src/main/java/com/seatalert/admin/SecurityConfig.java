package com.seatalert.admin;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

// 어떤 주소를 누가 쓸 수 있는지 정한다.
@Configuration
@EnableMethodSecurity // @AdminOnly를 켠다
class SecurityConfig {

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, AccessTokens accessTokens) throws Exception {
		return http
				.authorizeHttpRequests(requests -> requests
						// 로그인하러 오는 주소는 열어둔다.
						.requestMatchers("/api/admin/session", "/api/admin/session/refresh").permitAll()
						// 새 관리자 기능에 @AdminOnly를 빠뜨려도 여기서 막힌다.
						.requestMatchers("/api/admin/**").hasRole("ADMIN")
						// 학생이 쓰는 주소는 로그인 없이 쓴다.
						.anyRequest().permitAll())
				.addFilterBefore(new AccessTokenFilter(accessTokens), UsernamePasswordAuthenticationFilter.class)
				.exceptionHandling(errors -> errors
						.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
				// 서버는 로그인 상태를 기억하지 않고 요청마다 출입증을 본다.
				.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				// CSRF(다른 사이트가 내 쿠키로 몰래 요청하는 것) 막기는 쿠키만 보고 믿는 서버에 필요하다.
				// 관리자 기능은 쿠키가 아니라 출입증을 보고, 쿠키는 모두 SameSite라서 다른 사이트의 요청에는 안 실린다.
				.csrf(AbstractHttpConfigurer::disable)
				.logout(AbstractHttpConfigurer::disable) // 로그아웃은 AdminSessionController에서 한다
				.build();
	}
}
