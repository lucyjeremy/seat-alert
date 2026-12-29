package com.seatalert.admin;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.security.access.prepost.PreAuthorize;

// 이걸 붙인 기능은 관리자만 쓸 수 있다.
// 스프링이 기능을 실행하기 직전에 끼어들어 관리자인지 먼저 본다. 이렇게 앞뒤에 끼어드는 방식을 AOP라고 한다.
@Target({ ElementType.TYPE, ElementType.METHOD })
@Retention(RetentionPolicy.RUNTIME)
@PreAuthorize("hasRole('ADMIN')")
public @interface AdminOnly {
}
