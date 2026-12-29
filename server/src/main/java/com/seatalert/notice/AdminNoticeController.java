package com.seatalert.notice;

import java.time.Instant;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.admin.AdminOnly;

// 관리자가 공지를 쓰고 고치고 지우는 주소
@AdminOnly
@RestController
@RequestMapping("/api/admin/notices")
public class AdminNoticeController {

	private static final int MAX_TITLE = 100;
	private static final int MAX_CONTENT = 20_000;

	record NoticeRequest(String title, String content) {
	}

	private final NoticeRepository noticeRepository;

	AdminNoticeController(NoticeRepository noticeRepository) {
		this.noticeRepository = noticeRepository;
	}

	// 학생용 주소는 1분 전 것일 수 있어서, 관리자는 DB에서 바로 읽는다.
	@GetMapping
	public List<NoticeResponse> list() {
		return noticeRepository.findAllByOrderByIdDesc(NoticeController.MAX).stream().map(NoticeResponse::from).toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public NoticeResponse create(@RequestBody NoticeRequest body) {
		check(body);
		return NoticeResponse
				.from(noticeRepository.save(new Notice(body.title().strip(), body.content(), Instant.now())));
	}

	@PutMapping("/{id}")
	@Transactional
	public NoticeResponse change(@PathVariable Long id, @RequestBody NoticeRequest body) {
		check(body);
		Notice notice = noticeRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 공지예요"));
		notice.change(body.title().strip(), body.content(), Instant.now());
		return NoticeResponse.from(notice);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void remove(@PathVariable Long id) {
		noticeRepository.deleteById(id);
	}

	private static void check(NoticeRequest body) {
		if (body.title() == null || body.title().isBlank() || body.title().strip().length() > MAX_TITLE
				|| body.content() == null || body.content().isBlank() || body.content().length() > MAX_CONTENT) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "제목과 내용을 적어야 하고, 너무 길면 안 돼요");
		}
	}
}
