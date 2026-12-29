package com.seatalert.favorite;

import java.time.Duration;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.seatalert.cache.SharedCache;
import com.seatalert.device.DeviceCookie;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@RestController
@RequestMapping("/api/favorites")
public class FavoriteController {

	private final FavoriteService favoriteService;
	private final DeviceCookie deviceCookie;

	public FavoriteController(FavoriteService favoriteService, DeviceCookie deviceCookie) {
		this.favoriteService = favoriteService;
		this.deviceCookie = deviceCookie;
	}

	// 이 기기가 찜한 과목의 id 목록
	@GetMapping
	public List<Long> list(HttpServletRequest request, HttpServletResponse response) {
		return favoriteService.list(deviceCookie.readOrCreate(request, response));
	}

	// 이 과목을 찜한 기기 수. 누가 찜했는지는 알려주지 않는다.
	@GetMapping("/{courseId}/count")
	public ResponseEntity<Long> count(@PathVariable Long courseId) {
		return SharedCache.ok(favoriteService.count(courseId), Duration.ZERO, Duration.ofSeconds(10));
	}

	@PutMapping("/{courseId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void add(@PathVariable Long courseId, HttpServletRequest request, HttpServletResponse response) {
		favoriteService.add(deviceCookie.readOrCreate(request, response), courseId);
	}

	@DeleteMapping("/{courseId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void remove(@PathVariable Long courseId, HttpServletRequest request, HttpServletResponse response) {
		favoriteService.remove(deviceCookie.readOrCreate(request, response), courseId);
	}
}
